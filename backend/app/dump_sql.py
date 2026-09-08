"""
Dump the whole database to one portable .sql file.

    poetry run python -m app.dump_sql                  # schema + data -> dump.sql
    poetry run python -m app.dump_sql --out prod.sql
    poetry run python -m app.dump_sql --data-only
    poetry run python -m app.dump_sql --clean          # DROP TABLE ... CASCADE first
    poetry run python -m app.dump_sql --self-check     # verify SQL literal escaping

Restore into any Postgres (Neon / Supabase / RDS / plain docker):

    psql "$DATABASE_URL" -f dump.sql

pg_dump is deliberately not used: this speaks asyncpg, so it runs from any
machine that can reach the database with no postgres client binaries installed.

NOT included: files under backend/uploads/. Those live on disk, not in the
database. Copy them across too or every `stored_files` row points at nothing.
"""
import argparse
import asyncio
import datetime
import decimal
import json
import os
import sys

from dotenv import load_dotenv
from tortoise import Tortoise, connections
from tortoise.utils import get_schema_sql

from app.database import TORTOISE_ORM

ROWS_PER_INSERT = 500

# Child -> parent edges, so tables are dumped after the tables they reference.
# Self-references are excluded; those are handled by row order within the table.
FK_SQL = """
SELECT DISTINCT src.relname AS child, tgt.relname AS parent
FROM pg_constraint c
JOIN pg_class src ON src.oid = c.conrelid
JOIN pg_class tgt ON tgt.oid = c.confrelid
JOIN pg_namespace n ON n.oid = src.relnamespace
WHERE c.contype = 'f' AND n.nspname = 'public' AND src.relname <> tgt.relname
"""

COLS_SQL = """
SELECT column_name, is_identity, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = $1
ORDER BY ordinal_position
"""


def quote(text: str) -> str:
    """Single-quoted SQL literal. Relies on standard_conforming_strings=on,
    which the dump sets explicitly, so a backslash is just a backslash."""
    return "'" + text.replace("'", "''") + "'"


async def fetch(conn, sql: str, *params):
    """Tortoise's client wrapper, not raw asyncpg — execute_query returns
    (rowcount, rows)."""
    return (await conn.execute_query(sql, list(params)))[1]


def literal(value) -> str:
    """Render one Python value as a Postgres literal."""
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, float):
        if value != value:
            return "'NaN'::float8"
        if value in (float("inf"), float("-inf")):
            return "'-Infinity'::float8" if value < 0 else "'Infinity'::float8"
        return repr(value)
    if isinstance(value, (int, decimal.Decimal)):
        return str(value)
    if isinstance(value, (bytes, bytearray)):
        return "'\\x" + value.hex() + "'::bytea"
    if isinstance(value, (dict, list)):
        return quote(json.dumps(value, default=str))
    if isinstance(value, (datetime.datetime, datetime.date, datetime.time)):
        return quote(value.isoformat())
    return quote(str(value))


def toposort(tables: list[str], parents: dict[str, set[str]]) -> list[str]:
    """Parents before children. A cycle falls back to alphabetical for the
    tables left over — every FK in a cycle here is nullable, so the rows still
    load; only a future NOT NULL cycle would break, and that cannot be dumped
    as flat INSERTs anyway."""
    ordered: list[str] = []
    done: set[str] = set()
    remaining = sorted(tables)
    while remaining:
        # A self-reference is satisfied by row order inside the table, not table order.
        ready = [t for t in remaining if parents.get(t, set()) - {t} <= done]
        if not ready:
            print(f"[dump] WARNING: FK cycle among {remaining} - appending as-is", file=sys.stderr)
            return ordered + remaining
        for t in ready:
            ordered.append(t)
            done.add(t)
            remaining.remove(t)
    return ordered


async def table_order(conn) -> list[str]:
    """Only tables the models own. The schema section is generated from the
    models, so dumping data for anything else (e.g. a leftover `aerich`
    bookkeeping table) would emit INSERTs into a table the dump never creates."""
    live = {r["tablename"] for r in await fetch(
        conn, "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
    )}
    owned = {m._meta.db_table for m in Tortoise.apps["models"].values()}
    for m in Tortoise.apps["models"].values():
        for f in m._meta.m2m_fields:
            field = m._meta.fields_map[f]
            through = getattr(field, "through", None)
            if through:
                owned.add(through)
    for orphan in sorted(live - owned):
        print(f"[dump] skipping {orphan}: no model declares it", file=sys.stderr)
    tables = sorted(live & owned)
    parents: dict[str, set[str]] = {}
    for row in await fetch(conn, FK_SQL):
        if row["child"] in tables and row["parent"] in tables:
            parents.setdefault(row["child"], set()).add(row["parent"])
    return toposort(tables, parents)


async def dump_table(conn, table: str, out: list[str]) -> int:
    cols = await fetch(conn, COLS_SQL, table)
    names = [c["column_name"] for c in cols]
    if not names:
        return 0
    quoted = ", ".join(f'"{n}"' for n in names)
    # Ordinal 1 is the PK on every table here, so a self-referencing FK
    # (users.created_by) sees its parent row inserted first.
    rows = await fetch(conn, f'SELECT {quoted} FROM "{table}" ORDER BY 1')
    if not rows:
        out.append(f"-- {table}: empty")
        return 0

    out.append(f"-- {table}: {len(rows)} row(s)")
    for start in range(0, len(rows), ROWS_PER_INSERT):
        chunk = rows[start:start + ROWS_PER_INSERT]
        tuples = ",\n".join(
            "  (" + ", ".join(literal(r[n]) for n in names) + ")" for r in chunk
        )
        out.append(f'INSERT INTO "{table}" ({quoted}) VALUES\n{tuples};')

    # Re-point the identity/serial sequence past the highest id we just inserted,
    # otherwise the first insert in production collides on the primary key.
    for c in cols:
        if c["is_identity"] == "YES" or (c["column_default"] or "").startswith("nextval"):
            col = c["column_name"]
            out.append(
                f"SELECT setval(pg_get_serial_sequence('{table}', '{col}'), "
                f'COALESCE((SELECT MAX("{col}") FROM "{table}"), 1), '
                f'(SELECT MAX("{col}") IS NOT NULL FROM "{table}"));'
            )
    return len(rows)


async def check_drift(conn, tables: list[str]) -> None:
    """generate_schemas() never ALTERs, so a live table can lag the models.
    Say so loudly — the dumped schema comes from the models and would silently
    drop a column the data section still references."""
    for name, model in Tortoise.apps["models"].items():
        table = model._meta.db_table
        if table not in tables:
            print(f"[dump] WARNING: model {name} has no table {table!r} in this database", file=sys.stderr)
            continue
        live = {r["column_name"] for r in await fetch(conn, COLS_SQL, table)}
        declared = set(model._meta.fields_db_projection.values())
        if declared - live:
            print(f"[dump] WARNING: {table} is missing model column(s) {sorted(declared - live)}", file=sys.stderr)
        if live - declared:
            print(f"[dump] WARNING: {table} has column(s) no model declares: {sorted(live - declared)}", file=sys.stderr)


async def build(args) -> str:
    await Tortoise.init(config=TORTOISE_ORM)
    conn = connections.get("default")
    try:
        tables = await table_order(conn)
        await check_drift(conn, tables)

        out = [
            "-- Time Series Leaderboard database dump",
            f"-- generated {datetime.datetime.now(datetime.timezone.utc).isoformat()}",
            "-- restore with: psql \"$DATABASE_URL\" -f " + os.path.basename(args.out),
            "SET standard_conforming_strings = on;",
            "SET client_encoding = 'UTF8';",
            "BEGIN;",
        ]

        if args.clean and not args.data_only:
            out.append("\n-- ---- drop existing objects ----")
            out += [f'DROP TABLE IF EXISTS "{t}" CASCADE;' for t in reversed(tables)]

        if not args.data_only:
            out.append("\n-- ---- schema (from app/models/models.py) ----")
            out.append(get_schema_sql(conn, safe=True))

        if not args.schema_only:
            out.append("\n-- ---- data ----")
            total = 0
            for table in tables:
                total += await dump_table(conn, table, out)
            print(f"[dump] {total} row(s) across {len(tables)} table(s)")

        out.append("\nCOMMIT;")
        return "\n".join(out) + "\n"
    finally:
        await connections.close_all()


def _self_check() -> None:
    """The escaping is the only part that can silently corrupt a restore."""
    assert literal(None) == "NULL"
    assert literal(True) == "TRUE" and literal(False) == "FALSE"
    assert literal(7) == "7"
    assert literal(float("nan")) == "'NaN'::float8"
    assert literal(float("-inf")) == "'-Infinity'::float8"
    assert literal("plain") == "'plain'"
    # the injection case: a quote in admin-authored HTML must not end the literal
    assert literal("it's") == "'it''s'"
    assert literal("'; DROP TABLE users; --") == "'''; DROP TABLE users; --'"
    # standard_conforming_strings=on means backslashes stay literal, not escapes
    assert literal("C:\\path\\n") == "'C:\\path\\n'"
    assert literal({"a": [1, 2]}) == '\'{"a": [1, 2]}\''
    assert literal(datetime.date(2026, 8, 15)) == "'2026-08-15'"
    assert literal(b"\x00\xff") == "'\\x00ff'::bytea"
    # parents land before children, self-references ignored
    order = toposort(["results", "models", "users"], {"results": {"models"}, "users": {"users"}})
    assert order.index("models") < order.index("results"), order
    print("[dump] self-check passed")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--out", default="dump.sql", help="output file (default: dump.sql)")
    p.add_argument("--schema-only", action="store_true")
    p.add_argument("--data-only", action="store_true")
    p.add_argument("--clean", action="store_true", help="DROP TABLE ... CASCADE before creating")
    p.add_argument("--self-check", action="store_true", help="verify literal escaping and exit")
    args = p.parse_args()

    if args.self_check:
        _self_check()
        return
    if args.schema_only and args.data_only:
        p.error("--schema-only and --data-only are mutually exclusive")

    load_dotenv()
    sql = asyncio.run(build(args))
    with open(args.out, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(sql)
    print(f"[dump] wrote {args.out} ({len(sql.encode('utf-8')) / 1024:.0f} KiB)")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"[dump] FAILED: {type(exc).__name__}: {exc}", file=sys.stderr)
        sys.exit(1)
