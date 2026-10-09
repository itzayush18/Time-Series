"""Portable PostgreSQL backups and safe restores; never initializes the app.

Run from backend: uv run python -m app.db {seed,export,restore,verify} --help.
Connections come from DATABASE_URL (or --database-url-env), never CLI passwords.
PostgreSQL client binaries must be on PATH or selected with --pg-bin.
"""

from __future__ import annotations

import argparse
from contextlib import contextmanager
import json
import os
import re
import subprocess
import sys
import tempfile
import uuid
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit, urlunsplit

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DUMP = ROOT / "prod.sql"
_DUMP_VERSION = re.compile(r"^-- Dumped by pg_dump version (\d+)(?:\.|\s)", re.MULTILINE)
_DOLLAR_QUOTE = re.compile(r"\$(?:[A-Za-z_][A-Za-z_0-9]*)?\$")


class DatabaseToolError(Exception):
    """An actionable failure without connection credentials or SQL row data."""


def database_url(env_name: str) -> str:
    value = os.environ.get(env_name, "")
    try:
        _connection_options(value)
    except DatabaseToolError:
        raise DatabaseToolError(f"Set {env_name} to a PostgreSQL URL including a database name.")
    return value


def with_database(url: str, name: str) -> str:
    """Replace only the database, retaining credentials and SSL/query settings."""
    parsed = _split_url(url)
    # A libpq dbname query option overrides the URI path. Replace it too, so a
    # scratch connection can never accidentally point back to the source.
    query = "&".join(
        "dbname=" + quote(name, safe="") if unquote(part.partition("=")[0]) == "dbname" else part
        for part in parsed.query.split("&")
    )
    return urlunsplit(parsed._replace(path="/" + quote(name, safe=""), query=query))


def _identifier(value: str) -> str:
    return '"' + value.replace('"', '""') + '"'


def _split_url(url: str):
    # urllib rejects valid libpq multi-host authorities containing bracketed
    # IPv6 addresses. Parse the path/query separately and retain the authority.
    match = re.fullmatch(r"(postgres(?:ql)?://)([^/?#]*)(.*)", url, re.DOTALL)
    if not match:
        raise DatabaseToolError("PostgreSQL URL is malformed.")
    return urlsplit(match[1] + "localhost" + match[3])._replace(netloc=match[2])


def _connection_options(url: str) -> dict[str, str]:
    if any(ord(char) < 32 or ord(char) == 127 for char in url):
        raise DatabaseToolError("PostgreSQL URL contains unsupported control characters.")
    try:
        parsed = _split_url(url)
    except ValueError:
        raise DatabaseToolError("PostgreSQL URL is malformed.") from None
    if parsed.scheme not in {"postgres", "postgresql"} or not parsed.path.strip("/") or parsed.fragment:
        raise DatabaseToolError("Use a PostgreSQL URL including a database name and no fragment.")
    options = {"dbname": unquote(parsed.path[1:])}
    if "@" in parsed.netloc:
        credentials = parsed.netloc.rsplit("@", 1)[0]
        user, separator, password = credentials.partition(":")
        options["user"] = unquote(user)
        if separator:
            options["password"] = unquote(password)
    # libpq supports comma-separated hosts, with a port for each host, as well
    # as percent-encoded Unix socket paths and bracketed IPv6 addresses.
    hosts, ports = [], []
    authority = parsed.netloc.rsplit("@", 1)[-1]
    for address in authority.split(",") if authority else []:
        try:
            host = urlsplit("postgresql://" + address)
            hosts.append(unquote(host.hostname or ""))
            ports.append(str(host.port) if host.port is not None else "")
        except ValueError:
            raise DatabaseToolError("PostgreSQL URL contains an invalid port.") from None
    if hosts:
        options["host"] = ",".join(hosts)
        if any(ports):
            options["port"] = ",".join(ports)
    for part in parsed.query.split("&"):
        if not part:
            continue
        key, separator, value = part.partition("=")
        key, value = unquote(key), unquote(value)
        if not separator or not re.fullmatch(r"[a-z_]+", key) or key == "service":
            raise DatabaseToolError("PostgreSQL URL has an unsupported connection option.")
        if key == "ssl" and value == "true":
            key, value = "sslmode", "require"
        options[key] = value
    if any(ord(char) < 32 or ord(char) == 127 for value in options.values() for char in value):
        raise DatabaseToolError("PostgreSQL connection options contain unsupported control characters.")
    return options


@contextmanager
def _child_env(url: str):
    """Translate the URL to a private libpq service, preserving URL options.

    PGDATABASE is a database name, not an expanded URI. Service files support
    every libpq option without putting a connection string on the command line.
    The password uses PGPASSWORD to preserve whitespace and other characters
    that the line-oriented service file cannot represent.
    """
    options = _connection_options(url)
    env = os.environ.copy()
    env.pop("PGDATABASE", None)
    env["PGSERVICE"] = "time_series_db_tools"
    if "password" in options:
        env["PGPASSWORD"] = options.pop("password")
    env["PGCONNECT_TIMEOUT"] = "10"
    env["PGAPPNAME"] = "time-series-db-tools"
    env["PGCLIENTENCODING"] = "UTF8"
    for value in options.values():
        if value != value.rstrip() or len(value.encode("utf-8")) > 900:
            raise DatabaseToolError("A connection option cannot be safely represented in a libpq service file.")
    descriptor, service = tempfile.mkstemp(prefix="ts_db_service_", suffix=".conf")
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as handle:
            handle.write("[time_series_db_tools]\n")
            for key, value in options.items():
                handle.write(key + "=" + value + "\n")
        env["PGSERVICEFILE"] = service
        yield env
    finally:
        Path(service).unlink(missing_ok=True)


class PostgreSQL:
    def __init__(self, url: str, pg_bin: Path | None = None):
        self.url = url
        self.pg_bin = pg_bin

    def for_database(self, name: str) -> PostgreSQL:
        return PostgreSQL(with_database(self.url, name), self.pg_bin)

    def run(self, program: str, *args: str) -> str:
        executable = str(self.pg_bin / program) if self.pg_bin else program
        try:
            with _child_env(self.url) as env:
                result = subprocess.run(
                    [executable, *args], env=env,
                    capture_output=True, text=True, encoding="utf-8", errors="replace",
                    check=False, shell=False,
                )
        except FileNotFoundError:
            raise DatabaseToolError(
                f"{program} is unavailable. Install PostgreSQL clients or select their directory with --pg-bin."
            ) from None
        except OSError:
            raise DatabaseToolError(f"Could not start {program}; check the client installation.") from None
        if result.returncode:
            # psql errors may echo complete SQL rows, including password hashes.
            # Never forward raw stderr/stdout or the environment on failures.
            raise DatabaseToolError(
                f"{program} failed (exit {result.returncode}). Check connection access, permissions, and SQL compatibility."
            )
        return result.stdout.strip()

    def query(self, sql: str) -> str:
        return self.run("psql", "--no-psqlrc", "--no-password", "--quiet", "--tuples-only",
                        "--no-align", "--set=ON_ERROR_STOP=1", "--command=" + sql)

    def client_major(self, program: str) -> int:
        output = self.run(program, "--version")
        match = re.search(r"\(PostgreSQL\) (\d+)(?:\.|\s|$)", output)
        if not match:
            raise DatabaseToolError(f"Could not determine the {program} major version.")
        return int(match[1])

    def server_major(self) -> int:
        value = self.query("SHOW server_version_num;")
        if not value.isdecimal():
            raise DatabaseToolError("Could not determine the PostgreSQL server version.")
        return int(value) // 10000

    def require_restore_versions(self, dump_major: int | None) -> None:
        if dump_major is None:
            # Versionless application SQL is checked by the target parser during
            # its transactional restore; it carries no cross-version guarantee.
            return
        client, server = self.client_major("psql"), self.server_major()
        if client < dump_major or server < dump_major:
            raise DatabaseToolError(
                f"Dump requires PostgreSQL {dump_major} or newer; psql is {client}, destination is {server}. "
                "Use a matching-major pg_dump at the source; downgrading dumps is unsupported."
            )

    def require_empty(self) -> None:
        # Allow the standard empty public schema and plpgsql extension. Relations,
        # routines, other extensions/schemas, and standalone types are user data.
        result = self.query("""
            SELECT EXISTS (
                SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
            ) OR EXISTS (
                SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
                WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
            ) OR EXISTS (
                SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
                WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
            ) OR EXISTS (SELECT 1 FROM pg_extension WHERE extname <> 'plpgsql')
              OR EXISTS (SELECT 1 FROM pg_namespace
                WHERE nspname !~ '^pg_' AND nspname NOT IN ('public', 'information_schema'));
        """)
        if result != "f":
            raise DatabaseToolError("Restore requires an empty database. Create a new database; existing data was not changed.")

    def require_valid_constraints(self) -> None:
        result = self.query("""
            SELECT EXISTS (
                SELECT 1 FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
                WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
                  AND NOT c.convalidated
            ) OR EXISTS (
                SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
                JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
                  AND t.tgisinternal AND t.tgenabled NOT IN ('O', 'A')
            );
        """)
        if result != "f":
            raise DatabaseToolError("Restored database has unvalidated constraints or disabled constraint triggers.")


def validate_dump(path: Path) -> int | None:
    """Accept plain SQL without commands that escape one transaction.

    SQL strings, comments, function bodies, and COPY row data are excluded from
    transaction checks. A missing pg_dump header means compatibility is unknown
    until the target completes its transactional restore.
    """
    try:
        sql = path.read_text(encoding="utf-8")
    except (OSError, UnicodeError):
        raise DatabaseToolError("Could not read a UTF-8 SQL dump at the supplied path.") from None
    version = _DUMP_VERSION.search(sql)
    if not sql.strip():
        raise DatabaseToolError("SQL dump is empty.")
    pos, statement, line_start, copy_data = 0, [], True, False
    while pos < len(sql):
        if copy_data:
            end = sql.find("\n", pos)
            if end < 0:
                end = len(sql)
            if sql[pos:end].strip("\r") == r"\.":
                copy_data = False
            pos, line_start = end + 1, True
            continue
        char = sql[pos]
        if char == "\n":
            line_start = True
            statement.append(" ")
            pos += 1
            continue
        if line_start and char in " \t\r":
            pos += 1
            continue
        if char == "\\":
            end = sql.find("\n", pos)
            if end < 0:
                end = len(sql)
            command = sql[pos:end].strip()
            before = sql[sql.rfind("\n", 0, pos) + 1:pos]
            if (before.strip() or "".join(statement).strip()
                    or not re.fullmatch(r"\\(?:restrict|unrestrict)[ \t]+[A-Za-z0-9]+", command)):
                raise DatabaseToolError("Dump contains unsupported psql commands; export again with pg_dump.")
            pos = end
            continue
        line_start = False
        if sql.startswith("--", pos):
            end = sql.find("\n", pos)
            pos = len(sql) if end < 0 else end
            continue
        if sql.startswith("/*", pos):
            depth, pos = 1, pos + 2
            while pos < len(sql) and depth:
                if sql.startswith("/*", pos):
                    depth, pos = depth + 1, pos + 2
                elif sql.startswith("*/", pos):
                    depth, pos = depth - 1, pos + 2
                else:
                    pos += 1
            statement.append(" ")
            continue
        if char in "'\"":
            quote, pos = char, pos + 1
            while pos < len(sql):
                if sql[pos] == quote:
                    pos += 1
                    if pos < len(sql) and sql[pos] == quote:
                        pos += 1
                        continue
                    break
                # Native pg_dump uses E'...' for escaped strings.
                if quote == "'" and sql[pos] == "\\" and statement and statement[-1].upper().endswith("E"):
                    pos += 2
                else:
                    pos += 1
            statement.append(" ")
            continue
        dollar = _DOLLAR_QUOTE.match(sql, pos) if char == "$" else None
        if dollar:
            end = sql.find(dollar[0], dollar.end())
            pos = len(sql) if end < 0 else end + len(dollar[0])
            statement.append(" ")
            continue
        if char == ";":
            command = "".join(statement).strip().upper()
            if re.match(r"^(?:BEGIN|COMMIT|ROLLBACK|ABORT|END|START\s+TRANSACTION|PREPARE\s+TRANSACTION)\b", command):
                raise DatabaseToolError("Dump contains transaction controls; export again without embedded BEGIN/COMMIT.")
            copy_data = bool(re.match(r"^COPY\b.*\bFROM\s+STDIN\s*$", command, re.DOTALL))
            statement, pos = [], pos + 1
            if copy_data and pos < len(sql) and sql[pos] == "\r":
                pos += 1
            if copy_data and pos < len(sql) and sql[pos] == "\n":
                pos += 1
            continue
        statement.append(char)
        pos += 1
    if re.match(r"^(?:BEGIN|COMMIT|ROLLBACK|ABORT|END|START\s+TRANSACTION|PREPARE\s+TRANSACTION)\b",
                "".join(statement).strip().upper()):
        raise DatabaseToolError("Dump contains transaction controls; export again without embedded BEGIN/COMMIT.")
    if copy_data:
        raise DatabaseToolError("Dump contains an unterminated COPY section.")
    return int(version[1]) if version else None


def export_database(pg: PostgreSQL, path: Path) -> None:
    source, client = pg.server_major(), pg.client_major("pg_dump")
    if source != client:
        raise DatabaseToolError(
            f"Source PostgreSQL is {source}, pg_dump is {client}. Select PostgreSQL {source} clients with --pg-bin. "
            "Matching majors keep the SQL compatible with same-version servers (for example PostgreSQL 17 Docker)."
        )
    path = path.resolve()
    if not path.parent.is_dir():
        raise DatabaseToolError("Export directory does not exist.")
    descriptor, temporary = tempfile.mkstemp(prefix="." + path.name + ".", suffix=".tmp", dir=path.parent)
    os.close(descriptor)
    try:
        pg.run("pg_dump", "--no-password", "--format=plain", "--no-owner", "--no-privileges",
               "--no-tablespaces", "--quote-all-identifiers", "--encoding=UTF8", "--file=" + temporary)
        if validate_dump(Path(temporary)) != source:
            raise DatabaseToolError("pg_dump produced an incomplete or unexpected SQL header; previous export was preserved.")
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)
    print(f"Exported schema, data, constraints, and sequences to {path}.")


def restore_database(pg: PostgreSQL, path: Path) -> None:
    major = validate_dump(path)
    if major is None:
        print("SQL has no pg_dump version header; cross-version compatibility is unknown until restoration succeeds.")
    pg.require_restore_versions(major)
    pg.require_empty()
    pg.run("psql", "--no-psqlrc", "--no-password", "--set=ON_ERROR_STOP=1",
           "--single-transaction", "--file=" + str(path.resolve()))


def seed_database(pg: PostgreSQL, path: Path) -> None:
    """Create a missing database and populate it from the complete SQL snapshot.

    An existing database must be empty; seeding never overwrites user data.
    """
    validate_dump(path)
    name = _connection_options(pg.url)["dbname"]
    if name in {"postgres", "template0", "template1"}:
        raise DatabaseToolError("Seed an application database, not a PostgreSQL maintenance database.")
    admin = pg.for_database("postgres")
    databases = json.loads(admin.query("SELECT coalesce(json_agg(datname), '[]'::json) FROM pg_database;"))
    if name not in databases:
        admin.query(f"CREATE DATABASE {_identifier(name)} TEMPLATE template0;")
    restore_database(pg, path)


def table_counts(pg: PostgreSQL) -> dict[str, int]:
    rows = pg.query("""
        SELECT json_build_array(n.nspname, c.relname)::text
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relkind IN ('r', 'p') AND n.nspname !~ '^pg_'
          AND n.nspname <> 'information_schema' ORDER BY n.nspname, c.relname;
    """)
    result = {}
    for row in rows.splitlines():
        schema, table = json.loads(row)
        name = _identifier(schema) + "." + _identifier(table)
        count = pg.query(f"SELECT count(*) FROM {name};")
        if not count.isdecimal():
            raise DatabaseToolError("Could not read restored table counts.")
        result[f"{schema}.{table}"] = int(count)
    return result


def database_manifest(pg: PostgreSQL) -> dict:
    """Fingerprint every user table's rows, schema objects and sequence state.

    Row hashes preserve duplicates and include every column, including rich
    text, JSON, timestamps and NULLs. The manifest contains no raw row data.
    Pause writes when comparing a live database with a snapshot.
    """
    objects = json.loads(pg.query("""
        SELECT coalesce(json_agg(json_build_array(n.nspname, c.relname, c.relkind)
            ORDER BY n.nspname, c.relname), '[]'::json)
        FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema';
    """))
    data, sequences = [], []
    for schema, table, kind in objects:
        qualified = _identifier(schema) + "." + _identifier(table)
        label = "'" + (schema + "." + table).replace("'", "''") + "'"
        if kind in {"r", "p", "m"}:
            data.append(f"""SELECT {label} AS name,
                jsonb_build_object('rows', count(*), 'sha256',
                    encode(sha256(convert_to(coalesce(string_agg(h, '' ORDER BY h COLLATE "C"), ''), 'UTF8')), 'hex')) AS value
                FROM (SELECT encode(sha256(convert_to(to_jsonb(t)::text, 'UTF8')), 'hex') AS h
                      FROM {qualified} t) hashes""")
        elif kind == "S":
            sequences.append(f"SELECT {label} AS name, jsonb_build_object('last_value', last_value, 'is_called', is_called) AS value FROM {qualified}")
    def aggregate(parts):
        return "(SELECT jsonb_object_agg(name, value) FROM (" + " UNION ALL ".join(parts) + ") items)" if parts else "'{}'::jsonb"
    result = pg.query("""
        SET standard_conforming_strings=on;
        SET TIME ZONE 'UTC';
        SET extra_float_digits=3;
        SELECT jsonb_build_object(
          'schema', jsonb_build_object(
            'columns', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.schema, x.table_name, x.position), '[]'::jsonb) FROM (
              SELECT n.nspname AS schema, c.relname AS table_name, a.attnum AS position,
                a.attname AS name, format_type(a.atttypid,a.atttypmod) AS type,
                a.attnotnull AS not_null, pg_get_expr(d.adbin,d.adrelid) AS default_value,
                a.attidentity AS identity, a.attgenerated AS generated,
                coll.collname AS collation
              FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
              JOIN pg_namespace n ON n.oid=c.relnamespace
              LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
              LEFT JOIN pg_collation coll ON coll.oid=a.attcollation
              WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
                AND c.relkind IN ('r','p','v','m','f') AND a.attnum>0 AND NOT a.attisdropped
            ) x),
            'constraints', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.schema, x.table_name, x.name), '[]'::jsonb) FROM (
              SELECT n.nspname AS schema, t.relname AS table_name, c.conname AS name,
                pg_get_constraintdef(c.oid,true) AS definition, c.convalidated AS validated,
                c.condeferrable AS deferrable, c.condeferred AS initially_deferred
              FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace
              LEFT JOIN pg_class t ON t.oid=c.conrelid
              WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema'
            ) x),
            'indexes', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.schemaname,x.tablename,x.indexname), '[]'::jsonb) FROM (
              SELECT * FROM pg_indexes WHERE schemaname !~ '^pg_' AND schemaname <> 'information_schema'
            ) x),
            'sequence_definitions', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.schemaname,x.sequencename), '[]'::jsonb) FROM (
              SELECT schemaname,sequencename,data_type::text,start_value,min_value,max_value,increment_by,cycle,cache_size
              FROM pg_sequences WHERE schemaname !~ '^pg_' AND schemaname <> 'information_schema'
            ) x),
            'views', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.schemaname,x.viewname), '[]'::jsonb) FROM (
              SELECT schemaname,viewname,definition FROM pg_views WHERE schemaname !~ '^pg_' AND schemaname <> 'information_schema'
            ) x),
            'functions', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.schema,x.name,x.definition), '[]'::jsonb) FROM (
              SELECT n.nspname AS schema,p.proname AS name,pg_get_functiondef(p.oid) AS definition
              FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
              WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' AND p.prokind <> 'a'
            ) x),
            'triggers', (SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.schema,x.table_name,x.name), '[]'::jsonb) FROM (
              SELECT n.nspname AS schema,c.relname AS table_name,t.tgname AS name,
                pg_get_triggerdef(t.oid,true) AS definition,t.tgenabled AS enabled
              FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
              WHERE n.nspname !~ '^pg_' AND n.nspname <> 'information_schema' AND NOT t.tgisinternal
            ) x),
            'extensions', (SELECT coalesce(jsonb_agg(jsonb_build_array(extname,extversion) ORDER BY extname),'[]'::jsonb) FROM pg_extension)
          ),
          'data', """ + aggregate(data) + ", 'sequences', " + aggregate(sequences) + ");")
    return json.loads(result)


def compare_manifests(expected: dict, actual: dict) -> None:
    """Require exact agreement without exposing database rows in errors."""
    for category in ("schema", "data", "sequences"):
        if expected[category] != actual[category]:
            raise DatabaseToolError(f"Snapshot comparison failed: {category} differs. Database rows were not printed.")


def verify_dump(pg: PostgreSQL, path: Path, compare: bool = False) -> dict[str, int]:
    major = validate_dump(path)
    pg.require_restore_versions(major)
    admin = pg.for_database("postgres")
    name = "ts_leaderboard_verify_" + uuid.uuid4().hex
    # Do not use IF NOT EXISTS or reuse an existing database. A failed CREATE
    # must never authorize deleting a database we did not create.
    admin.query(f"CREATE DATABASE {_identifier(name)} TEMPLATE template0;")
    try:
        scratch = pg.for_database(name)
        restore_database(scratch, path)
        scratch.require_valid_constraints()
        if compare:
            compare_manifests(database_manifest(scratch), database_manifest(pg))
            pg.require_valid_constraints()
            print("Exact snapshot comparison passed: all rows, schema objects and sequence states match.")
        counts = table_counts(scratch)
        for table, count in counts.items():
            print(f"{table}: {count} rows")
        print(f"Verified restoration with constraints enabled: {len(counts)} tables.")
        if not compare:
            print("This does not compare live data. Use --compare to check every row, schema object and sequence against the configured database.")
        return counts
    finally:
        try:
            admin.query(f"DROP DATABASE {_identifier(name)} WITH (FORCE);")
        except DatabaseToolError:
            raise DatabaseToolError(
                f"Could not remove scratch database {name}. Remove it manually after checking permissions."
            ) from None


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    subcommands = parser.add_subparsers(dest="command", required=True)
    commands = {
        "seed": "Create a missing database and restore the SQL snapshot into an empty target.",
        "export": "Save the live database schema, rows and sequences to SQL.",
        "restore": "Restore the SQL snapshot into an existing empty database.",
        "verify": "Restore into a disposable database and optionally compare with live data.",
    }
    for command, description in commands.items():
        child = subcommands.add_parser(command, help=description, description=description)
        child.add_argument("--database-url-env", default="DATABASE_URL", metavar="NAME", help="connection environment variable (default: DATABASE_URL)")
        child.add_argument("--pg-bin", type=Path, help="directory containing psql and pg_dump")
        if command == "export":
            child.add_argument("--out", type=Path, default=DEFAULT_DUMP, help="output file (default: root prod.sql)")
        else:
            child.add_argument("path", type=Path, nargs="?", default=DEFAULT_DUMP, help="SQL snapshot (default: root prod.sql)")
        if command == "verify":
            child.add_argument("--compare", action="store_true", help="also compare every row, schema object and sequence with DATABASE_URL; pause writes first")
    args = parser.parse_args(argv)
    load_dotenv(ROOT / "backend.env", override=False)
    try:
        pg = PostgreSQL(database_url(args.database_url_env), args.pg_bin)
        if args.command == "export":
            export_database(pg, args.out)
        elif args.command in {"seed", "restore"}:
            if args.command == "seed":
                seed_database(pg, args.path)
            else:
                restore_database(pg, args.path)
            print("Restored schema and data. The database is ready for the API.")
        else:
            verify_dump(pg, args.path, compare=args.compare)
        return 0
    except (DatabaseToolError, OSError) as exc:
        # Filesystem errors can contain paths but should never contain URLs.
        message = str(exc) if isinstance(exc, DatabaseToolError) else "Filesystem operation failed; check paths and permissions."
        print(f"Database operation failed: {message}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
