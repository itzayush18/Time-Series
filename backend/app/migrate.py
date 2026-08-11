"""
Migration runner — executes every migration in order, then exits.

Usage:
    poetry run python -m app.migrate

Runs automatically before the API starts (see the Dockerfile CMD), so a
`docker compose pull && docker compose up -d` applies schema changes with no
manual step.

Why this opens its own connection
---------------------------------
It deliberately does NOT use `app.database.init_db()`, because that calls
`Tortoise.generate_schemas(safe=True)`, which tries to create indexes for
columns the models declare. On a database whose tables predate those columns
that fails outright (e.g. indexing `datasets.uuid` before `uuid` exists), so
schema generation must happen *after* migrations, not before. The API's own
startup handles it once migrations have brought the columns into line.

Adding a migration
------------------
Write `app/migrate_<name>.py` exposing `async def migrate(conn)`, then append it
to MIGRATIONS below. Two rules:

  1. Every migration MUST be idempotent — it reruns on every container start.
  2. Raise on failure. A raised exception exits non-zero and stops the API from
     starting, which is what you want: better a container that refuses to boot
     than one serving requests against a half-migrated database.
"""
import asyncio
import sys

from tortoise import Tortoise

from app.database import TORTOISE_ORM
from app.migrate_admin_to_users import migrate as admin_users_to_users
from app.migrate_add_missing_columns import migrate as add_missing_columns
from app.migrate_model_submissions import migrate as add_model_submissions

# (label, coroutine function) — applied top to bottom.
# Order matters: rename tables before reconciling their columns, so the
# reconciliation pass sees final table names.
MIGRATIONS = [
    ("consolidate admin_users into users", admin_users_to_users),
    ("add missing columns to existing tables", add_missing_columns),
    ("add model_submissions and audit_log tables", add_model_submissions),
]


async def run_all() -> None:
    # Connect WITHOUT generate_schemas — see module docstring.
    await Tortoise.init(config=TORTOISE_ORM)
    conn = Tortoise.get_connection("default")
    try:
        for label, fn in MIGRATIONS:
            print(f"[migrate] ---- {label} ----")
            await fn(conn)
        print(f"[migrate] {len(MIGRATIONS)} migration(s) complete.")
    finally:
        await Tortoise.close_connections()


if __name__ == "__main__":
    try:
        asyncio.run(run_all())
    except Exception as exc:
        print(f"[migrate] FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
