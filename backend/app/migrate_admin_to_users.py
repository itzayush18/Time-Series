"""
Migration: consolidate `admin_users` into a single `users` table.

Usage:
    poetry run python -m app.migrate_admin_to_users

Normally invoked by `app.migrate`, which runs on container start.

Context
-------
The `AdminUser` model was renamed to `User` (table `admin_users` -> `users`).
A database that already booted the new code may contain an EMPTY, unreferenced
`users` table created by `generate_schemas`, sitting alongside the real
`admin_users` table. That empty table must be dropped before the rename.

In PostgreSQL, `ALTER TABLE ... RENAME TO` automatically updates every foreign
key constraint that references the table, so `datasets.submitted_by_id`,
`datasets.reviewed_by_id`, `dataset_audit_logs.performed_by_id` and the
self-reference `created_by_id` all follow the rename with no extra work.

Idempotent. Raises if it cannot safely complete, so the caller fails loudly
instead of booting an app whose accounts are stranded in the old table.
"""
import asyncio
import sys

from tortoise import Tortoise

from app.database import TORTOISE_ORM


async def table_exists(conn, name: str) -> bool:
    rows = await conn.execute_query(
        "SELECT 1 FROM information_schema.tables "
        "WHERE table_schema = 'public' AND table_name = $1",
        [name],
    )
    return len(rows[1]) > 0


async def row_count(conn, name: str) -> int:
    rows = await conn.execute_query(f'SELECT count(*) AS c FROM "{name}"')
    return rows[1][0]["c"]


async def migrate(conn) -> None:
    has_admin = await table_exists(conn, "admin_users")
    has_users = await table_exists(conn, "users")

    if not has_admin:
        if has_users:
            print("[MIGRATE] Only `users` exists — already migrated. Nothing to do.")
        else:
            print("[MIGRATE] Neither table exists — fresh database, nothing to do.")
        return

    admin_rows = await row_count(conn, "admin_users")
    print(f"[MIGRATE] `admin_users` found with {admin_rows} row(s).")

    if has_users:
        users_rows = await row_count(conn, "users")
        if users_rows > 0:
            # Both tables hold data. Refuse to guess which is authoritative.
            raise RuntimeError(
                f"both `admin_users` ({admin_rows} rows) and `users` "
                f"({users_rows} rows) contain data — merge them by hand; "
                "this script will not choose for you"
            )
        print("[MIGRATE] Dropping empty auto-created `users` table...")
        await conn.execute_script("DROP TABLE users CASCADE;")

    print("[MIGRATE] Renaming `admin_users` -> `users` (foreign keys follow automatically)...")
    await conn.execute_script("ALTER TABLE admin_users RENAME TO users;")

    final = await row_count(conn, "users")
    print(f"[MIGRATE] Done. `users` now holds {final} row(s).")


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
