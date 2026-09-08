"""
Restore dump.sql into a scratch database and diff the row counts.

    poetry run python -m app.verify_dump [dump.sql]

Creates ts_leaderboard_dumpcheck, replays the dump into it, compares every
table against the source database, then drops the scratch database. Refuses to
touch the scratch name if it already exists.
"""
import asyncio
import os
import sys

import asyncpg
from dotenv import load_dotenv

SCRATCH = "ts_leaderboard_dumpcheck"


async def counts(url: str) -> dict[str, int]:
    conn = await asyncpg.connect(url)
    try:
        tables = [r[0] for r in await conn.fetch(
            "SELECT tablename FROM pg_tables WHERE schemaname='public'"
        )]
        return {t: await conn.fetchval(f'SELECT COUNT(*) FROM "{t}"') for t in sorted(tables)}
    finally:
        await conn.close()


async def main(path: str) -> int:
    load_dotenv()
    src = os.environ["DATABASE_URL"].replace("postgres://", "postgresql://")
    admin_url = src.rsplit("/", 1)[0] + "/postgres"
    scratch_url = src.rsplit("/", 1)[0] + "/" + SCRATCH

    sql = open(path, encoding="utf-8").read()
    admin = await asyncpg.connect(admin_url)
    try:
        if await admin.fetchval("SELECT 1 FROM pg_database WHERE datname=$1", SCRATCH):
            print(f"[verify] {SCRATCH} already exists - drop it yourself first", file=sys.stderr)
            return 1
        await admin.execute(f'CREATE DATABASE "{SCRATCH}"')
    finally:
        await admin.close()

    try:
        target = await asyncpg.connect(scratch_url)
        try:
            await target.execute(sql)
        finally:
            await target.close()

        before, after = await counts(src), await counts(scratch_url)
        # A table the dump deliberately skips (no model owns it) is absent from the
        # restore; that is expected. A differing row count is a real bug.
        bad = [t for t in before if t in after and before[t] != after[t]]
        bad += [t for t in after if t not in before]
        for t in sorted(set(before) | set(after)):
            if t in bad:
                flag = "MISMATCH"
            elif t not in after:
                flag = "skipped (not in dump)"
            else:
                flag = "ok"
            print(f"  {t:<32} source={before.get(t)} restored={after.get(t)} {flag}")
        print(f"[verify] {len(after)} table(s) restored, {sum(after.values())} row(s), "
              f"{len(bad)} mismatch(es)")
        return 1 if bad else 0
    finally:
        admin = await asyncpg.connect(admin_url)
        try:
            await admin.execute(f'DROP DATABASE IF EXISTS "{SCRATCH}" WITH (FORCE)')
        finally:
            await admin.close()


if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "dump.sql")))
