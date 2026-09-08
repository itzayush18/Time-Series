# Deploying the database

Three mechanisms, all still in play:

1. **Empty database** → start the API. `Tortoise.generate_schemas(safe=True)`
   (`app/database.py`) creates every missing table from `app/models/models.py`.
   Then `poetry run python -m app.seed` for tasks, metrics, `task_metrics`, the
   superadmin, site settings, guide pages and papers.
2. **Copying an existing database** → dump it and restore the file. This is the
   current path for standing up production from your local data.
3. **Schema changes after that** → Aerich. `aerich migrate` then `aerich upgrade`.

The one-off `app/migrate*.py` scripts are gone; every database is past them.

## Aerich state

The baseline was regenerated on 2026-08-15 against an empty database, so
`migrations/models/0_20260815171852_init.py` now describes all 15 tables —
including `task_metrics` and every v2 `datasets` column. The version row in the
live `aerich` table points at it, so aerich's snapshot matches reality:

```
$ poetry run aerich migrate   ->  No changes detected
$ poetry run aerich upgrade   ->  No upgrade items found
```

The previous baseline only knew about `datasets`, `metrics`, `models`, `tasks`,
`results`; everything else had been created by `generate_schemas`, so the next
`aerich migrate` would have emitted `ALTER TABLE "datasets" ADD "uuid"` and
friends and failed on a database that already had those columns. Fixed.

From here, a model change is the normal two-step:

```bash
poetry run aerich migrate --name what_changed
poetry run aerich upgrade
```

`generate_schemas` still creates any missing **table** on startup, so a new table
appears without a migration. A new **column** on an existing table does not —
that needs `aerich migrate`.

## Dump

```bash
cd backend
poetry run python -m app.dump_sql                 # schema + data -> dump.sql
poetry run python -m app.dump_sql --out prod.sql
poetry run python -m app.dump_sql --data-only     # rows only
poetry run python -m app.dump_sql --clean         # DROP TABLE ... CASCADE first
poetry run python -m app.dump_sql --self-check    # verify literal escaping
```

`pg_dump` is not used: the script talks asyncpg over `DATABASE_URL`, so it runs
from any machine that can reach the database with no postgres client installed.
It emits `CREATE TABLE IF NOT EXISTS` from the models, then batched `INSERT`s in
foreign-key order, then `setval` on every sequence so the first insert in
production does not collide on a primary key. The whole file is one transaction.

The `aerich` version table is included, so migration history travels with the
data and `aerich upgrade` on the new server knows what has already been applied.

Tables no model owns are skipped with a warning — the schema section is generated
from the models, so data for a table it never creates could not load.

## Restore

```bash
psql "$DATABASE_URL" -f dump.sql
```

Works against Neon, Supabase, RDS or a plain postgres container. No superuser
needed: no `session_replication_role`, no ownership or extension statements.

## Verify a dump before trusting it

```bash
poetry run python -m app.verify_dump dump.sql
```

Creates `ts_leaderboard_dumpcheck`, replays the file into it, diffs every table's
row count against the source, then drops the scratch database. Exits non-zero on
any mismatch.

## Two things the dump does not carry

- **Uploaded files.** `backend/uploads/` is on disk, not in the database. Copy it
  across as well or every `stored_files` row points at nothing.
  `docker-compose.yml` bind-mounts `./uploads:/app/uploads` on the backend
  service, so on the VPS put the files in `./uploads` next to the compose file:

  ```bash
  rsync -av backend/uploads/ user@vps:/srv/time-series/uploads/
  ```

  Before that mount existed, a `docker compose pull && up -d` destroyed every
  uploaded file while the database rows survived.
- **Environment.** `ADMIN_SECRET_KEY` (required, the app will not boot without
  it), `DATABASE_URL`, `CORS_ALLOW_ORIGINS`. See `backend.env.example`.

## Full VPS bring-up

```bash
# local
cd backend && poetry run python -m app.dump_sql --out prod.sql
poetry run python -m app.verify_dump prod.sql        # 0 mismatches before you ship it

# copy across
scp prod.sql user@vps:/srv/time-series/
rsync -av backend/uploads/ user@vps:/srv/time-series/uploads/

# on the vps
cp backend.env.example backend.env && $EDITOR backend.env   # set ADMIN_SECRET_KEY, CORS_ALLOW_ORIGINS
docker compose up -d db
docker compose exec -T db psql -U postgres -d ts_leaderboard < prod.sql
docker compose up -d
```

## Password hashes are in the dump

`users` rows include bcrypt hashes. `*.sql` is gitignored; keep it that way and
do not attach dumps to issues or chats.
