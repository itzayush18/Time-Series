"""
Migration: Add model_submissions and model_submission_audit_logs tables.

Normally invoked by `app.migrate`, which runs automatically on container
start (see the Dockerfile CMD). Can also be run standalone:

    cd backend
    poetry run python -m app.migrate_model_submissions

All statements are fully idempotent (CREATE TABLE IF NOT EXISTS /
CREATE INDEX IF NOT EXISTS), so re-running on an already-migrated database
is always a safe no-op.
"""
import asyncio
import os
import sys

from tortoise import Tortoise


async def migrate(conn) -> None:
    """Create model_submissions and model_submission_audit_logs tables."""

    await conn.execute_script("""
        CREATE TABLE IF NOT EXISTS model_submissions (
            id               SERIAL PRIMARY KEY,
            uuid             UUID UNIQUE NOT NULL DEFAULT gen_random_uuid(),
            name             VARCHAR(255) NOT NULL,
            description      TEXT,
            paper_url        VARCHAR(512),
            github_url       VARCHAR(512),
            paper_title      VARCHAR(512),
            authors          JSONB,
            publication_year INTEGER,
            tags             JSONB,
            supported_tasks  JSONB,
            content          TEXT,
            file_id          UUID REFERENCES stored_files(uuid) ON DELETE SET NULL,
            approval_status  VARCHAR(50) NOT NULL DEFAULT 'pending',
            is_published     BOOLEAN NOT NULL DEFAULT FALSE,
            submitted_by_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
            reviewed_by_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
            reviewed_at      TIMESTAMPTZ,
            admin_notes      TEXT,
            created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
        CREATE INDEX IF NOT EXISTS idx_model_submissions_uuid ON model_submissions(uuid);
        CREATE INDEX IF NOT EXISTS idx_model_submissions_name ON model_submissions(name);
    """)
    print("[migrate] model_submissions table: OK")

    await conn.execute_script("""
        CREATE TABLE IF NOT EXISTS model_submission_audit_logs (
            uuid                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            model_submission_id INTEGER NOT NULL REFERENCES model_submissions(id) ON DELETE CASCADE,
            action              VARCHAR(50) NOT NULL,
            performed_by_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
            notes               TEXT,
            created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    """)
    print("[migrate] model_submission_audit_logs table: OK")


# ---------------------------------------------------------------------------
# Standalone entry-point (kept for manual use / CI scripts)
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    from dotenv import load_dotenv
    load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

    from app.database import TORTOISE_ORM

    async def _run_standalone():
        await Tortoise.init(config=TORTOISE_ORM)
        conn = Tortoise.get_connection("default")
        try:
            await migrate(conn)
            print("[migrate] Done.")
        finally:
            await Tortoise.close_connections()

    try:
        asyncio.run(_run_standalone())
    except Exception as exc:
        print(f"[migrate] FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
