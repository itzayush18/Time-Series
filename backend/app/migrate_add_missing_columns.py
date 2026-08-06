"""
Migration: add any model column that is missing from an existing table.

Usage:
    poetry run python -m app.migrate_add_missing_columns

Why this exists
---------------
`init_db()` calls `Tortoise.generate_schemas(safe=True)`, which CREATEs missing
tables but never ALTERs existing ones. So a database whose `tasks` / `datasets`
tables were created by an older schema keeps the old column set forever, and the
app 500s with `UndefinedColumnError: column "content" does not exist` the moment
a query selects a newer field.

This walks every Tortoise model, compares its expected columns against
`information_schema`, and issues `ALTER TABLE ... ADD COLUMN` for whatever is
absent. Tables that do not exist at all are skipped — `generate_schemas` creates
those correctly on its own.

Columns are added NULLable regardless of what the model declares, because
existing rows have no value to put in them. A DEFAULT is attached where one can
be derived (model default, NOW() for auto timestamps, gen_random_uuid() for
UUIDs) so existing rows get sensible values instead of NULL.

Idempotent: re-running finds nothing missing and does nothing.
"""
import asyncio
import sys

from tortoise import Tortoise

from app.database import TORTOISE_ORM

# Internal bookkeeping table owned by aerich, not by our models.
SKIP_TABLES = {"aerich"}


def sql_literal(value) -> str:
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, (int, float)):
        return str(value)
    escaped = str(value).replace("'", "''")
    return f"'{escaped}'"


def default_clause(field) -> str:
    """Best-effort DEFAULT so existing rows are backfilled with something sane."""
    if getattr(field, "auto_now", False) or getattr(field, "auto_now_add", False):
        return " DEFAULT NOW()"

    default = getattr(field, "default", None)
    if default is not None and not callable(default):
        return f" DEFAULT {sql_literal(default)}"

    # uuid4 default (or any UUID pk) -> let Postgres generate one per row.
    if type(field).__name__ == "UUIDField":
        return " DEFAULT gen_random_uuid()"

    return ""


async def existing_columns(conn, table: str) -> set:
    rows = await conn.execute_query(
        "SELECT column_name FROM information_schema.columns "
        "WHERE table_schema = 'public' AND table_name = $1",
        [table],
    )
    return {r["column_name"] for r in rows[1]}


async def table_exists(conn, table: str) -> bool:
    rows = await conn.execute_query(
        "SELECT 1 FROM information_schema.tables "
        "WHERE table_schema = 'public' AND table_name = $1",
        [table],
    )
    return len(rows[1]) > 0


async def migrate(conn) -> None:
    added_total = 0

    for model in Tortoise.apps.get("models", {}).values():
        table = model._meta.db_table
        if table in SKIP_TABLES:
            continue
        if not await table_exists(conn, table):
            # generate_schemas() builds absent tables complete and correct.
            continue

        present = await existing_columns(conn, table)

        for column in model._meta.db_fields:
            if column in present:
                continue

            field = model._meta.fields_map.get(column)
            if field is None:
                continue

            try:
                sql_type = field.get_for_dialect("postgres", "SQL_TYPE")
            except Exception:
                sql_type = None
            if not sql_type:
                continue

            stmt = f'ALTER TABLE "{table}" ADD COLUMN "{column}" {sql_type}{default_clause(field)};'
            await conn.execute_script(stmt)
            print(f"[MIGRATE]   + {table}.{column} {sql_type}")
            added_total += 1

            # Preserve uniqueness for fields the model marks unique.
            if getattr(field, "unique", False):
                idx = f"{table}_{column}_uniq"
                await conn.execute_script(
                    f'CREATE UNIQUE INDEX IF NOT EXISTS "{idx}" ON "{table}" ("{column}");'
                )
                print(f"[MIGRATE]     unique index {idx}")

    if added_total:
        print(f"[MIGRATE] Added {added_total} missing column(s).")
    else:
        print("[MIGRATE] All model columns already present — nothing to do.")


async def _standalone() -> None:
    await Tortoise.init(config=TORTOISE_ORM)
    try:
        await migrate(Tortoise.get_connection("default"))
    finally:
        await Tortoise.close_connections()


if __name__ == "__main__":
    try:
        asyncio.run(_standalone())
    except Exception as exc:
        print(f"[MIGRATE] FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
