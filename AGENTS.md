# Repository guidance

FastAPI + Tortoise ORM + PostgreSQL backend in `backend/`; Next.js 16 + React 19 frontend in `frontend/`; pinned evaluation worker in `benchmark/`. Root README is the sole setup/deployment/benchmark guide.

Read `frontend/AGENTS.md` and relevant installed Next.js docs before writing frontend code. Use npm and `package-lock.json`. Backend Python is pinned to 3.12.

## Commands

From `backend/`:

```sh
uv sync --frozen
uv run python -m app.db export --out ../prod.sql
uv run python -m app.db verify ../prod.sql --compare
uv run python -m app.db seed ../prod.sql
uv run uvicorn app.main:app --reload
uv run pytest
```

From `frontend/`: `npm ci`, `npm run dev`, `npm run lint`, `npm run build`.

From root: `python -m pytest benchmark/tests` and `python benchmark/run_benchmark.py --plan`. Do not run actual benchmarks on the user's laptop; evaluation belongs on a GPU worker.

## Database and data

Development uses SQL provisioning, with no migration files, Aerich dependency or history table. `app.db seed` creates a missing database and restores private root `prod.sql`, including schema, application data and sequence state. Commands default to root `prod.sql`. Existing targets must be empty; do not overwrite user edits. `init_db()` connects only. API startup optionally syncs superadmin credentials from the environment through `app.auth`; it never provisions tables or catalogue data. Keep SQL schema aligned with ORM models and verify the whole database with `app.db verify --compare` after exporting. Introduce a migration baseline when moving to a persistent server deployment. Back up before any destructive reset; local resets require an explicit user request and exact target checks.

`app.db` wraps native `pg_dump`/`psql`: atomic exports, populated-target refusal, transaction validation and unique disposable verification databases. `--compare` checks every row, schema object and sequence; pause writes before comparing. Pass database URLs through environment variables; never print credentials. Match source/pg_dump major versions and restore native dumps to the same/newer PostgreSQL. SQL snapshots and uploads are private runtime data, excluded from source and container build contexts.

API tests use only `ts_leaderboard_test`; their fixture validates the database name before dropping/recreating public schema. Minimal test-only task/metric data lives in `tests/conftest.py`. Never test against an application database. Maintenance unit tests override that fixture and mock process/database boundaries.

Historical results without run identity/provenance are legacy, not verified pinned-protocol benchmarks. Do not invent scores or provenance. Worker uploads require successful completion, finite metrics and matching experiment identity.

## Backend conventions

Flow: `routes → services → repositories → models`, with Pydantic schemas at the boundary. Repositories return schemas, not ORM objects. Routes may access models directly for transactions/relations. Register routers in `app/main.py` and `app/routes/__init__.py`.

CMS data lives in `Task.content`, `Dataset.content`, `PageContent`, `SiteSetting` and `ResearchPaper`. Preserve incoming HTML sanitation validators in `app/schemas/schemas.py`.

One users table holds user/admin/superadmin accounts. Signing key is mandatory. Model/dataset/result writes are admin-only; `tests/test_route_auth.py` asserts write dependencies. Optional `SUPERADMIN_PASSWORD` provisions an account on startup; an empty value disables this. Reuse the signup password policy, never promote an existing non-superadmin or change its profile/active status, and avoid rewriting matching hashes. `SUPERADMIN_EMAIL` is optional for new accounts. There is no separate password-reset script.

Uploads are temporary files with SHA-256 checksums. Submissions create pending, unpublished datasets and audit records. Review is idempotent/transactional; approval promotes files. Dataset UUID is public, ID internal. Reduce filenames to basenames and resolve all stored paths through `resolve_stored_path`; do not trust raw storage paths.

`task_metrics` defines accepted/primary metrics; runtime readers live in `app/services/task_metrics.py`. Admin routes manage it and `/tasks/config` exposes it. Unconfigured tasks accept any metric. Direction comes from `Metric.higher_is_better`. Overall scores average configured primary metrics across datasets/horizons; preserve dynamic tasks.

Results carry lookback, horizon, mask rate, run identity and provenance. Preserve these dimensions in updates; a model name alone does not identify an experiment.

## Worker and storage

Only `benchmark/tsl` holds upstream models. Do not copy model files into the API. Protocol/commit are pinned in `benchmark/protocol.json`; parse upstream scripts and report unsupported coverage rather than silently changing settings.

Workers load root `benchmark.env` only and preserve process variables. Keep signing keys/database credentials off GPU workers. Private R2 holds dataset bytes; workers cache verified files locally and record hashes. SQL holds metadata, not files. Back up uploads/R2 separately and preserve paths.

Concurrent workers need separate checkouts/output directories. Future public submissions require isolated execution infrastructure.
