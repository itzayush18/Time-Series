# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Monorepo for a time series model leaderboard platform. FastAPI + Tortoise ORM + PostgreSQL backend (`backend/`), Next.js 16 App Router frontend (`frontend/`). Deployed via `docker-compose.yml` (db + backend + frontend, images pulled from `ghcr.io/itzayush18/time-series/*`).

**`frontend/AGENTS.md` applies to all frontend work**: this is Next.js 16 + React 19, which has breaking changes from older versions. Read the relevant guide in `frontend/node_modules/next/dist/docs/` before writing frontend code rather than relying on memory.

## Commands

Backend (run from `backend/`, Python 3.12 — pyproject pins `>=3.12,<3.13`):

```bash
uv sync
uv run uvicorn app.main:app --reload   # http://localhost:8000/docs
uv run aerich migrate                  # generate a migration from model changes
uv run aerich upgrade                  # apply migrations
uv run pytest                          # 24 tests, all passing
uv run pytest tests/test_api.py::test_name   # single test
uv run python -m app.seed              # populate DB (tasks, metrics, task_metrics, users, settings, page content, papers)
uv run python -m app.dump_sql          # portable schema+data SQL for production
uv run python -m app.verify_dump       # replay a dump into a scratch DB and diff row counts
uv run python -m app.r2_sync --check     # verify credentials and bucket
uv run python -m app.r2_sync --dry-run   # print the plan, no uploads, no writes
uv run python -m app.r2_sync             # upload, then map
uv run python -m app.r2_sync --dry-run # plan the dataset corpus upload to Cloudflare R2
```

Frontend (run from `frontend/`):

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run lint     # eslint (flat config, no explicit target arg)
```

Tests use a **separate database** (`ts_leaderboard_test`) — `tests/conftest.py` hardcodes that URL and rebuilds it with `DROP SCHEMA public CASCADE` per test, so never point it at a real database. It asserts the database name ends in `_test` before dropping. The whole schema goes rather than a table list because `generate_schemas` never ALTERs, so a new column on an existing table would otherwise never reach the test database.

## Architecture

### Request flow

`routes/ → services/ → repositories/ → models/`, with `schemas/` (Pydantic) as the boundary type. Repositories return **Pydantic schemas, not ORM objects** (`repos.py`), so services compose already-serialized data. Routes that need ORM behavior (relations, transactions) import models directly instead of going through repos — `dataset_submissions.py` and `admin.py` do this deliberately.

All routers are registered in `app/main.py` and re-exported from `app/routes/__init__.py`. Adding a route means touching both.

### Data is database-backed, not hardcoded

Guide/dataset prose lives in the database, in three places:

- `Task.content` — HTML for task overview guide pages
- `Dataset.content` — HTML for per-dataset guide pages
- `PageContent` table (slug-keyed) — remaining CMS pages
- `SiteSetting` (key/value) — homepage titles, task card blurbs
- `ResearchPaper` — the papers index

`app/seed.py` is the one-shot populator for all of the above. It is **not** wired into app startup (`lifespan` only calls `init_db`/`close_db`), so it must be run manually against a fresh database. Note `seed_research_papers` deletes every existing paper before inserting its 274 literals, so re-running it discards anything an admin added through `/admin/papers`.

Content is authored through the admin panel (Tiptap editor → HTML). Incoming HTML is sanitized in `app/schemas/schemas.py` via `app/sanitize.py` (`nh3`) — keep that validator on any new field that accepts rich text.

### Auth and users

**One table, `users`, holds every account.** The `User` model has a `role` of `"user"` / `"admin"` / `"superadmin"`. There is no separate admin table — an older `AdminUser`/`admin_users` model was consolidated into this, and the one-off rename script has been deleted now that every database is past it.

Dependency ladder in `app/auth.py`, each building on the last:

- `get_current_user` — any active account
- `get_current_admin` — role in admin/superadmin
- `get_current_superadmin` — superadmin only (user management)

JWT via `python-jose`, bcrypt hashes, signed with `ADMIN_SECRET_KEY` (defaults to a weak literal — must be set in the environment for any real deployment). Both `/auth/login` and `/admin/login` exist and issue the same token type; `/auth/login` takes an `admin_login` flag that additionally asserts the account has an admin role.

### Account creation

`create_user_account` in `app/auth.py` is the **only** place an account is created from a request — `POST /auth/register` and `POST /admin/users` both call it, so both normalise the username, enforce the same username/email uniqueness (409 on conflict, including on the unique-index race) and store the same profile.

The field rules live in `app/schemas/schemas.py` as annotated types, one definition each:

- `StrongPassword` — 12+ characters with a lowercase, an uppercase, a digit and a symbol. Every password field in the app is declared with it, including `UserUpdate.password`. `frontend/src/components/AccountFields.tsx` mirrors the rules as a live checklist; the server is what enforces them.
- `UserProfileIn` — `full_name`, `email` (lowercased, unique) and `education` are **required**; `phone`, `linkedin_url`, `github_url` optional. Blank optional URLs become NULL and non-`http(s)` ones are rejected via `is_safe_url`.

The columns are nullable on `User` because accounts predate them (`migrations/models/1_20260828102459_add_user_profile_fields.py`), so read them as optional — `UserAccountRead` types them `Optional`.

`/auth/register` responds with a **token**, not a profile: signing up logs you in. `UserAccountRead` is the single response shape for `/auth/me`, `/admin/me` and `/admin/users`, mirrored by one `UserAccount` interface in `api.ts` (`AdminUser` and `UserProfile` are aliases of it).

### Dataset submission lifecycle

Users submit datasets that admins approve, spanning `routes/dataset_submissions.py`, `services/file_service.py`, and `services/duplicate_detector.py`:

1. `POST /datasets/upload-file` → streams to `backend/uploads/temp/`, records a `StoredFile` with a SHA-256 checksum and `status="temp"`
2. `POST /datasets/submit` → creates `Dataset` with `approval_status="pending"`, `is_published=False`, plus a `DatasetAuditLog` row
3. Admin review → on approve, file is promoted to `uploads/published/` and `is_published` flips true; on reject, the file is marked for cleanup

The review endpoint is idempotent (re-reviewing to the same status returns early) and transactional. `Dataset.uuid` is the public identifier used in submission URLs; `Dataset.id` is internal. Checksums are what `duplicate_detector` uses to flag re-uploads.

### The dataset corpus lives in Cloudflare R2

The actual benchmark files — 4.2 GB, too large for the repo or the `uploads/` bind mount — sit in a **private** R2 bucket and are mapped to `datasets` rows by `app/r2_sync.py`:

```bash
uv run python -m app.r2_sync --check     # verify credentials and bucket
uv run python -m app.r2_sync --dry-run   # print the plan, no uploads, no writes
uv run python -m app.r2_sync             # upload, then map
```

Keys mirror the source tree under a `datasets/` prefix (`datasets/ETT-small/ETTh1.csv`). One `stored_files` row per object with `storage_path = "r2://<bucket>/<key>"`, linked to its datasets through `dataset_files`. Because the path is not local, `resolve_stored_path` **rejects** an `r2://` row outright rather than letting the caller report a misleading "missing from disk" — nothing serves these files to the browser today, they are for internal evaluation.

`DATASET_FILES` in that module is the mapping, and it is deliberately an explicit literal rather than a directory walk: one folder feeds several rows (`ETT-small` → four `ETT*` rows, `m4` → six `M4-*` rows), four rows are named differently from their folder (`ECL`→`electricity`, `ILI`→`illness`, `Exchange`→`exchange_rate`, `Weather`→`weather`), and the four shared `m4` files belong to all six M4 rows at once. `tests/test_r2_plan.py` pins those three non-obvious cases.

The script is safe to re-run: an object already in the bucket at the same size is skipped, `stored_files` is keyed on `storage_path`, and each dataset's links are cleared and rebuilt (the join table carries no unique constraint).

### Leaderboard scoring

`RankingService.get_overall_leaderboard` (`services/services.py`) reduces each model to one number per task using a fixed primary metric per task — MSE for long-term forecasting and imputation, SMAPE for short-term, Accuracy for classification, F1 for anomaly detection. Values are averaged across all datasets/horizons for that pair, then combined into an overall score. Metric direction comes from `Metric.higher_is_better`, so a new metric must set that correctly or rankings invert.

## Schema provisioning

Two things are in play, and they are not the same mechanism:

- `init_db()` calls `Tortoise.generate_schemas(safe=True)` on every startup, which creates any **missing table** from the current models. This is what has actually been provisioning the schema.
- **Aerich** is the migration tool, kept for schema changes going forward (`uv run aerich migrate` / `uv run aerich upgrade`). Config lives in `[tool.aerich]` in `pyproject.toml`; `aerich.models` is registered in `TORTOISE_ORM` so the `aerich` version table is managed.

The one-off `app/migrate*.py` scripts (admin_users rename, missing-column reconciler, model_submissions creator, ts_models seeder) have been deleted — every database is past them.

**The Aerich baseline was regenerated on 2026-08-15** (`migrations/models/0_20260815171852_init.py`) and now describes all 15 tables, including `task_metrics` and every v2 `datasets` column. The old 2026-06-30 baseline knew only `datasets`, `metrics`, `models`, `tasks`, `results`, so a diff against it emitted `ALTER TABLE "datasets" ADD "uuid"` and would have failed on any real database.

On top of it sit `1_20260828102459_add_user_profile_fields.py` (the six `users` profile columns), `2_20260906013501_stored_file_dataset.py` and `3_20260906014728_dataset_files_link.py`, all applied on the dev database. `aerich migrate` reports "No changes detected" from here.

Migration 2 added a `dataset_id` FK to `stored_files` and 3 removes it again, replacing it with the `dataset_files` join table. Two migrations rather than one because the pair is forward-only: **a plain FK from `stored_files` back to `datasets` cannot exist.** `Dataset.file` already points at `StoredFile`, so a reverse FK makes the two tables mutually dependent and `generate_schemas` — which runs on every startup — dies with `Can't create schema due to cyclic fk references`, taking the whole API down. Aerich will happily generate and apply that migration, because Postgres adds the constraint by ALTER and does not care. Any future "which files belong to this row" link needs a join table or an M2M, not a back-reference.

`generate_schemas` creates tables but **never ALTERs** them, so a new column on an existing table needs a real migration. A brand new **table** is created automatically — which is why task/metric configuration lives in its own `task_metrics` table instead of as a column on `tasks`.

Moving a database between servers is dump/restore, not migration:

```bash
uv run python -m app.dump_sql --out prod.sql   # portable schema + data, no pg_dump needed
uv run python -m app.verify_dump prod.sql      # replay into a scratch DB, diff row counts
psql "$DATABASE_URL" -f prod.sql                   # restore anywhere
```

The dump includes the `aerich` table, so migration history travels with the data. It does **not** include `backend/uploads/` — those files are on disk and must be copied separately. See `backend/DEPLOY.md`.

## Task/metric configuration is data

`task_metrics` rows decide which metrics a task accepts and which one the leaderboard ranks on. This replaced `TASK_METRIC_MAPPING`, `METRIC_CHOICES` and `task_primary_metric` dict literals, which meant an admin-created task or metric could never receive a result.

- `app/services/task_metrics.py` is the only reader; `seed_defaults()` populates the five built-in tasks and is idempotent.
- A task with **no** `task_metrics` rows accepts any metric — adding a task never dead-ends.
- `GET /tasks/config` exposes each task with its metrics, `higher_is_better`, and primary metric. The frontend should build its task tabs and metric columns from this rather than hardcoded arrays.
- Managed through `GET/POST /admin/metrics`, `POST /admin/tasks`, `GET/PUT /admin/tasks/{name}/metrics`.

`OverallLeaderboardEntry.scores` is a task-name-keyed dict; the five fixed fields (`long_term`, `short_term`, …) are still populated as a mirror for the current frontend.

## Auth invariants

`ADMIN_SECRET_KEY` has no default — `app/auth.py` raises at import if it is unset, so a deployment that forgets it fails loudly instead of signing tokens with a guessable literal.

`POST /models`, `POST /datasets` and `POST /results` are **admin-only**. They were unauthenticated, and `Dataset` defaults to `approval_status="approved"`/`is_published=True`, so an anonymous POST published straight to the public site. `tests/test_route_auth.py` asserts every write route carries an auth dependency; add new public writes to its `PUBLIC_WRITES` allowlist deliberately.

Uploaded filenames are reduced to a basename in `save_uploaded_file`, and every on-disk path goes through `resolve_stored_path`, which refuses anything outside the upload root. `storage_path` is data and older rows may contain `..`, so never resolve that column directly.
