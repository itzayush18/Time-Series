"""PostgreSQL maintenance unit tests: no server, ORM, or model training."""

import subprocess
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app import db

URL = "postgresql://owner:private-password@localhost:5432/leaderboard?sslmode=require&connect_timeout=4"
DUMP = "-- Dumped by pg_dump version 17.6\nCREATE TABLE public.tasks (id integer PRIMARY KEY);\n"


@pytest.fixture(autouse=True)
def clean_database():
    """Override the API test fixture: these tests must never touch a database."""


@pytest.fixture
def sql_file(tmp_path):
    path = tmp_path / "prod.sql"
    path.write_text(DUMP, encoding="utf-8")
    return path


def test_connection_preserves_options_and_credentials_off_argv(monkeypatch):
    calls = []

    def run(argv, **kwargs):
        service = Path(kwargs["env"]["PGSERVICEFILE"])
        calls.append((argv, kwargs, service.read_text(encoding="utf-8")))
        return SimpleNamespace(returncode=0, stdout="170006\n", stderr="")

    monkeypatch.setattr(subprocess, "run", run)
    assert db.PostgreSQL(URL).server_major() == 17
    argv, kwargs, service = calls[0]
    assert all("private-password" not in arg and "postgresql://" not in arg for arg in argv)
    assert "PGDATABASE" not in kwargs["env"]
    assert kwargs["env"]["PGPASSWORD"] == "private-password"
    assert "host=localhost\n" in service and "dbname=leaderboard\n" in service
    assert "sslmode=require\n" in service and "connect_timeout=4\n" in service
    assert "private-password" not in service
    assert not Path(kwargs["env"]["PGSERVICEFILE"]).exists()
    assert kwargs["shell"] is False
    assert kwargs["check"] is False
    assert db.with_database(URL, "postgres") == URL.replace("/leaderboard?", "/postgres?")


def test_query_database_override_is_replaced_for_scratch_connections():
    url = URL + "&dbname=source&options=-c%20timezone%3DUTC"
    scratch = db.with_database(url, "scratch")
    assert "dbname=scratch" in scratch and "dbname=source" not in scratch
    assert db._connection_options(scratch)["dbname"] == "scratch"
    assert db._connection_options(scratch)["options"] == "-c timezone=UTC"


def test_url_password_special_characters_and_query_plus_are_preserved():
    options = db._connection_options("postgresql://owner:p%20%23%5C%27%20@localhost/db?options=-c%20tag%3Da+b")
    assert options["password"] == "p #\\' "
    assert options["options"] == "-c tag=a+b"


def test_connection_supports_multi_hosts_ipv6_and_socket_paths():
    options = db._connection_options("postgresql://owner@host1:5432,[::1]:5433/db?sslmode=require")
    assert options["host"] == "host1,::1" and options["port"] == "5432,5433"
    assert db._connection_options("postgresql://owner@%2Ftmp/db")["host"] == "/tmp"


def test_connection_options_cannot_inject_service_file_lines():
    with pytest.raises(db.DatabaseToolError, match="control characters"):
        with db._child_env(URL + "&options=a%0Ahost%3Dother"):
            pytest.fail("unsafe service file value accepted")


@pytest.mark.parametrize("suffix", ["&password=a%00b", "&user=owner%09other", "&options=a%0Db", "&password=a%7Fb", "\n"])
def test_connection_rejects_raw_and_decoded_control_characters(suffix):
    with pytest.raises(db.DatabaseToolError, match="control characters"):
        db._connection_options(URL + suffix)


def test_connection_query_credentials_override_uri_authority():
    options = db._connection_options(URL + "&user=other&password=replacement")
    assert options["user"] == "other" and options["password"] == "replacement"


def test_failed_client_does_not_echo_credentials_or_rows(monkeypatch):
    services = []

    def run(*args, **kwargs):
        service = Path(kwargs["env"]["PGSERVICEFILE"])
        assert service.exists()
        services.append(service)
        return SimpleNamespace(returncode=3, stdout=URL, stderr="password_hash='secret-hash' " + URL)

    monkeypatch.setattr(subprocess, "run", run)
    with pytest.raises(db.DatabaseToolError) as error:
        db.PostgreSQL(URL).query("SELECT 1;")
    assert "exit 3" in str(error.value)
    assert "private-password" not in str(error.value)
    assert "secret-hash" not in str(error.value)
    assert services and all(not service.exists() for service in services)


def test_missing_clients_have_actionable_error(monkeypatch):
    def run(*args, **kwargs):
        raise FileNotFoundError

    monkeypatch.setattr(subprocess, "run", run)
    with pytest.raises(db.DatabaseToolError, match="--pg-bin"):
        db.PostgreSQL(URL).run("pg_dump", "--version")


def test_export_is_atomic_and_uses_native_dump(monkeypatch, tmp_path):
    output = tmp_path / "prod.sql"
    output.write_text("previous backup", encoding="utf-8")
    commands = []

    def run(argv, **kwargs):
        commands.append(argv)
        if argv[0] == "pg_dump" and "--version" in argv:
            return SimpleNamespace(returncode=0, stdout="pg_dump (PostgreSQL) 17.6", stderr="")
        if argv[0] == "psql":
            return SimpleNamespace(returncode=0, stdout="170006", stderr="")
        temporary = Path(next(arg.partition("=")[2] for arg in argv if arg.startswith("--file=")))
        assert temporary != output
        assert output.read_text(encoding="utf-8") == "previous backup"
        temporary.write_text(DUMP, encoding="utf-8")
        return SimpleNamespace(returncode=0, stdout="", stderr="")

    monkeypatch.setattr(subprocess, "run", run)
    db.export_database(db.PostgreSQL(URL), output)
    assert output.read_text(encoding="utf-8") == DUMP
    assert list(tmp_path.iterdir()) == [output]
    dump_command = commands[-1]
    assert "--no-owner" in dump_command and "--no-privileges" in dump_command
    assert "--clean" not in dump_command and "--create" not in dump_command


def test_failed_export_preserves_previous_backup(monkeypatch, tmp_path):
    output = tmp_path / "prod.sql"
    output.write_text("previous backup", encoding="utf-8")
    pg = db.PostgreSQL(URL)
    monkeypatch.setattr(pg, "server_major", lambda: 17)
    monkeypatch.setattr(pg, "client_major", lambda program: 17)

    def fail(*args):
        raise db.DatabaseToolError("pg_dump failed")

    monkeypatch.setattr(pg, "run", fail)
    with pytest.raises(db.DatabaseToolError):
        db.export_database(pg, output)
    assert output.read_text(encoding="utf-8") == "previous backup"
    assert list(tmp_path.iterdir()) == [output]


def test_export_version_mismatch_is_explicit(monkeypatch, tmp_path):
    pg = db.PostgreSQL(URL)
    monkeypatch.setattr(pg, "server_major", lambda: 17)
    monkeypatch.setattr(pg, "client_major", lambda program: 18)
    with pytest.raises(db.DatabaseToolError, match="Source PostgreSQL is 17, pg_dump is 18"):
        db.export_database(pg, tmp_path / "prod.sql")
    assert not list(tmp_path.iterdir())


def test_restore_refuses_populated_target_before_import(monkeypatch, sql_file):
    calls = []
    pg = db.PostgreSQL(URL)
    monkeypatch.setattr(pg, "require_restore_versions", lambda major: None)
    monkeypatch.setattr(pg, "query", lambda sql: "t")
    monkeypatch.setattr(pg, "run", lambda *args: calls.append(args))
    with pytest.raises(db.DatabaseToolError, match="empty database"):
        db.restore_database(pg, sql_file)
    assert calls == []


def test_restore_uses_one_transaction_and_stops_at_errors(monkeypatch, sql_file):
    calls = []
    pg = db.PostgreSQL(URL)
    monkeypatch.setattr(pg, "require_restore_versions", lambda major: None)
    monkeypatch.setattr(pg, "query", lambda sql: "f")
    monkeypatch.setattr(pg, "run", lambda *args: calls.append(args))
    db.restore_database(pg, sql_file)
    assert len(calls) == 1
    assert "--single-transaction" in calls[0]
    assert "--set=ON_ERROR_STOP=1" in calls[0]
    assert "--no-psqlrc" in calls[0]


def test_restore_rejects_newer_dump_for_older_server(monkeypatch):
    pg = db.PostgreSQL(URL)
    monkeypatch.setattr(pg, "server_major", lambda: 17)
    monkeypatch.setattr(pg, "client_major", lambda program: 18)
    with pytest.raises(db.DatabaseToolError, match="destination is 17"):
        pg.require_restore_versions(18)
    pg.require_restore_versions(17)


@pytest.mark.parametrize("transaction", ["BEGIN;", "COMMIT;", "START TRANSACTION;", "ROLLBACK;", "ABORT;", "ABORT", "END;", "COMMIT"])
def test_embedded_transactions_are_rejected(sql_file, transaction):
    sql_file.write_text(DUMP + transaction, encoding="utf-8")
    with pytest.raises(db.DatabaseToolError, match="transaction controls"):
        db.validate_dump(sql_file)


@pytest.mark.parametrize("command", [
    r"\connect other_database", r"\i other.sql", r"\! echo secret", r"\set ON_ERROR_STOP off",
    r"SELECT 1; \connect other_database", r"SELECT 1 \! echo secret",
    r"SELECT 1; \restrict key123", r"\restrict key123 extra", r"\unrestrict invalid-key",
])
def test_dump_cannot_switch_connections_or_include_scripts(sql_file, command):
    sql_file.write_text(DUMP + command + "\n", encoding="utf-8")
    with pytest.raises(db.DatabaseToolError, match="unsupported psql commands"):
        db.validate_dump(sql_file)


def test_validation_handles_real_dump_strings_comments_functions_and_copy(sql_file):
    sql_file.write_text(r"""-- Dumped by pg_dump version 17.6
\restrict key123
/* BEGIN; /* COMMIT; */ END; */
CREATE FUNCTION f() RETURNS text LANGUAGE sql AS $body$SELECT 'BEGIN;';$body$;
INSERT INTO text_rows VALUES ('COMMIT;', E'BEGIN; \' quote');
COPY public.text_rows (value) FROM stdin;
BEGIN;
\connect is copy data
\.
\unrestrict key123
""", encoding="utf-8")
    assert db.validate_dump(sql_file) == 17


def test_versionless_sql_is_allowed_but_transactions_still_rejected(sql_file):
    sql_file.write_text("CREATE TABLE tasks (id integer);", encoding="utf-8")
    assert db.validate_dump(sql_file) is None
    sql_file.write_text("BEGIN; CREATE TABLE tasks (id integer); COMMIT;", encoding="utf-8")
    with pytest.raises(db.DatabaseToolError):
        db.validate_dump(sql_file)


def test_verify_cleans_only_scratch_database_it_created(monkeypatch, sql_file):
    events = []
    pg = db.PostgreSQL(URL)
    admin = db.PostgreSQL(db.with_database(URL, "postgres"))
    scratch = db.PostgreSQL(db.with_database(URL, "scratch"))
    monkeypatch.setattr(pg, "require_restore_versions", lambda major: None)

    def for_database(name):
        if name == "postgres":
            return admin
        assert name.startswith("ts_leaderboard_verify_")
        events.append(("scratch", name))
        return scratch

    monkeypatch.setattr(pg, "for_database", for_database)
    monkeypatch.setattr(admin, "query", lambda sql: events.append(("admin", sql)))

    def restore(target, path):
        assert target is scratch
        raise db.DatabaseToolError("invalid dump")

    monkeypatch.setattr(db, "restore_database", restore)
    with pytest.raises(db.DatabaseToolError, match="invalid dump"):
        db.verify_dump(pg, sql_file)
    create, drop = events[0][1], events[-1][1]
    assert create.startswith("CREATE DATABASE")
    assert drop.startswith("DROP DATABASE") and "WITH (FORCE)" in drop
    assert events[1][1] in create and events[1][1] in drop


def test_verify_never_drops_database_after_failed_create(monkeypatch, sql_file):
    pg = db.PostgreSQL(URL)
    monkeypatch.setattr(pg, "require_restore_versions", lambda major: None)
    monkeypatch.setattr(pg, "for_database", lambda name: pg)
    queries = []

    def query(sql):
        queries.append(sql)
        raise db.DatabaseToolError("permission denied")

    monkeypatch.setattr(pg, "query", query)
    with pytest.raises(db.DatabaseToolError, match="permission denied"):
        db.verify_dump(pg, sql_file)
    assert len(queries) == 1 and queries[0].startswith("CREATE DATABASE")


def test_verify_reports_snapshot_counts_without_claiming_source_equality(monkeypatch, sql_file, capsys):
    pg = db.PostgreSQL(URL)
    monkeypatch.setattr(pg, "require_restore_versions", lambda major: None)
    monkeypatch.setattr(pg, "for_database", lambda name: pg)
    monkeypatch.setattr(pg, "query", lambda sql: "")
    monkeypatch.setattr(pg, "require_valid_constraints", lambda: None)
    monkeypatch.setattr(db, "restore_database", lambda target, path: None)
    monkeypatch.setattr(db, "table_counts", lambda target: {"public.tasks": 5})
    assert db.verify_dump(pg, sql_file) == {"public.tasks": 5}
    output = capsys.readouterr().out
    assert "public.tasks: 5 rows" in output
    assert "does not compare" in output


def test_verification_rejects_unvalidated_constraints(monkeypatch):
    pg = db.PostgreSQL(URL)
    monkeypatch.setattr(pg, "query", lambda sql: "t")
    with pytest.raises(db.DatabaseToolError, match="unvalidated constraints"):
        pg.require_valid_constraints()


def test_scratch_cleanup_failure_identifies_owned_database(monkeypatch, sql_file):
    pg = db.PostgreSQL(URL)
    monkeypatch.setattr(pg, "require_restore_versions", lambda major: None)
    monkeypatch.setattr(pg, "for_database", lambda name: pg)
    monkeypatch.setattr(pg, "require_valid_constraints", lambda: None)
    monkeypatch.setattr(db, "restore_database", lambda target, path: None)
    monkeypatch.setattr(db, "table_counts", lambda target: {})

    def query(sql):
        if sql.startswith("DROP DATABASE"):
            raise db.DatabaseToolError("no drop permission")
        return ""

    monkeypatch.setattr(pg, "query", query)
    with pytest.raises(db.DatabaseToolError, match="Could not remove scratch database ts_leaderboard_verify_"):
        db.verify_dump(pg, sql_file)


def test_table_counts_quote_identifiers_and_preserve_unicode(monkeypatch):
    pg = db.PostgreSQL(URL)
    queries = []

    def query(sql):
        queries.append(sql)
        return '["public", "模型\\\"; DROP TABLE users;--"]' if len(queries) == 1 else "5"

    monkeypatch.setattr(pg, "query", query)
    assert db.table_counts(pg) == {'public.模型"; DROP TABLE users;--': 5}
    assert queries[-1] == 'SELECT count(*) FROM "public"."模型""; DROP TABLE users;--";'


@pytest.mark.parametrize("exists", [True, False])
def test_seed_creates_only_a_missing_database_then_restores(monkeypatch, sql_file, exists):
    pg = db.PostgreSQL(URL)
    commands, restored = [], []
    def query(sql):
        commands.append(sql)
        return '["postgres", "leaderboard"]' if exists else '["postgres"]'
    monkeypatch.setattr(pg, "for_database", lambda name: SimpleNamespace(query=query))
    monkeypatch.setattr(db, "restore_database", lambda target, path: restored.append((target, path)))
    db.seed_database(pg, sql_file)
    assert any(sql.startswith("CREATE DATABASE") for sql in commands) is not exists
    assert not any("DROP" in sql for sql in commands)
    assert restored == [(pg, sql_file)]


@pytest.mark.parametrize("name", ["postgres", "template0", "template1"])
def test_seed_refuses_maintenance_databases(sql_file, name):
    pg = db.PostgreSQL(db.with_database(URL, name))
    with pytest.raises(db.DatabaseToolError, match="maintenance"):
        db.seed_database(pg, sql_file)


@pytest.mark.parametrize("category", ["schema", "data", "sequences"])
def test_deep_comparison_rejects_differences_without_printing_rows(category):
    expected = {"schema": {}, "data": {}, "sequences": {}}
    actual = {**expected, category: {"changed": "private account data"}}
    with pytest.raises(db.DatabaseToolError, match=category) as error:
        db.compare_manifests(expected, actual)
    assert "private account data" not in str(error.value)


def test_deep_comparison_accepts_equal_manifests():
    manifest = {"schema": {"columns": []}, "data": {"public.users": {"rows": 4, "sha256": "abc"}}, "sequences": {}}
    db.compare_manifests(manifest, manifest)


async def test_api_startup_provisions_accounts_after_connecting_and_closes_on_failure(monkeypatch):
    from app import main
    events = []
    async def connect():
        events.append("connect")
    async def provision():
        events.append("provision")
        raise ValueError("invalid environment credentials")
    close = AsyncMock()
    monkeypatch.setattr(main, "init_db", connect)
    monkeypatch.setattr(main, "sync_superadmin_from_env", provision)
    monkeypatch.setattr(main, "close_db", close)
    with pytest.raises(ValueError, match="invalid environment"):
        async with main.lifespan(main.app):
            pytest.fail("Startup should fail before accepting requests")
    assert events == ["connect", "provision"]
    close.assert_awaited_once()


async def test_api_shutdown_closes_connections(monkeypatch):
    from app import main
    connect, provision, close = AsyncMock(), AsyncMock(), AsyncMock()
    monkeypatch.setattr(main, "init_db", connect)
    monkeypatch.setattr(main, "sync_superadmin_from_env", provision)
    monkeypatch.setattr(main, "close_db", close)
    async with main.lifespan(main.app):
        connect.assert_awaited_once()
        provision.assert_awaited_once()
        close.assert_not_awaited()
    close.assert_awaited_once()
