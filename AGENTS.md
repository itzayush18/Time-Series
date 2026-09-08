# AGENTS.md

This file provides guidance to Codex (Codex.ai/code) when working with code in this repository.

## Overview

Monorepo for a time series model leaderboard platform. FastAPI + Tortoise ORM + PostgreSQL backend (`backend/`), Next.js 16 App Router frontend (`frontend/`). Deployed via `docker-compose.yml` (db + backend + frontend, images pulled from `ghcr.io/itzayush18/time-series/*`).

**`frontend/AGENTS.md` applies to all frontend work**: this is Next.js 16 + React 19, which has breaking changes from older versions. Read the relevant guide in `frontend/node_modules/next/dist/docs/` before writing frontend code rather than relying on memory.

## Commands

Backend (run from `backend/`, Python 3.12 — pyproject pins `>=3.12,<3.13`):

```bash
poetry install
poetry run uvicorn app.main:app --reload   # http://localhost:8000/docs
poetry run aerich migrate                  # generate a migration from model changes
poetry run aerich upgrade                  # apply migrations
poetry run pytest                          # 13 tests, all passing
poetry run pytest tests/test_api.py::test_name   # single test
poetry run python -m app.seed              # populate DB (tasks, metrics, task_metrics, users, settings, page content, papers)
poetry run python -m app.dump_sql          # portable schema+data SQL for production
poetry run python -m app.verify_dump       # replay a dump into a scratch DB and diff row counts
```

Frontend (run from `frontend/`):

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
npm run lint     # eslint (flat config, no explicit target arg)
```

Tests use a **separate database** (`ts_leaderboard_test`) — `tests/conftest.py` hardcodes that URL and DROPs/recreates core tables per test, so never point it at a real database.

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

### Dataset submission lifecycle

Users submit datasets that admins approve, spanning `routes/dataset_submissions.py`, `services/file_service.py`, and `services/duplicate_detector.py`:

1. `POST /datasets/upload-file` → streams to `backend/uploads/temp/`, records a `StoredFile` with a SHA-256 checksum and `status="temp"`
2. `POST /datasets/submit` → creates `Dataset` with `approval_status="pending"`, `is_published=False`, plus a `DatasetAuditLog` row
3. Admin review → on approve, file is promoted to `uploads/published/` and `is_published` flips true; on reject, the file is marked for cleanup

The review endpoint is idempotent (re-reviewing to the same status returns early) and transactional. `Dataset.uuid` is the public identifier used in submission URLs; `Dataset.id` is internal. Checksums are what `duplicate_detector` uses to flag re-uploads.

### Leaderboard scoring

`RankingService.get_overall_leaderboard` (`services/services.py`) reduces each model to one number per task using a fixed primary metric per task — MSE for long-term forecasting and imputation, SMAPE for short-term, Accuracy for classification, F1 for anomaly detection. Values are averaged across all datasets/horizons for that pair, then combined into an overall score. Metric direction comes from `Metric.higher_is_better`, so a new metric must set that correctly or rankings invert.

## Schema provisioning

Two things are in play, and they are not the same mechanism:

- `init_db()` calls `Tortoise.generate_schemas(safe=True)` on every startup, which creates any **missing table** from the current models. This is what has actually been provisioning the schema.
- **Aerich** is the migration tool, kept for schema changes going forward (`poetry run aerich migrate` / `aerich upgrade`). Config lives in `[tool.aerich]` in `pyproject.toml`; `aerich.models` is registered in `TORTOISE_ORM` so the `aerich` version table is managed.

The one-off `app/migrate*.py` scripts (admin_users rename, missing-column reconciler, model_submissions creator, ts_models seeder) have been deleted — every database is past them.

**The Aerich baseline was regenerated on 2026-08-15** (`migrations/models/0_20260815171852_init.py`) and now describes all 15 tables, including `task_metrics` and every v2 `datasets` column. The live `aerich` row points at it, so `aerich migrate` reports "No changes detected" and `aerich upgrade` reports "No upgrade items found". The old 2026-06-30 baseline knew only `datasets`, `metrics`, `models`, `tasks`, `results`, so a diff against it emitted `ALTER TABLE "datasets" ADD "uuid"` and would have failed on any real database.

`generate_schemas` creates tables but **never ALTERs** them, so a new column on an existing table needs a real migration. A brand new **table** is created automatically — which is why task/metric configuration lives in its own `task_metrics` table instead of as a column on `tasks`.

Moving a database between servers is dump/restore, not migration:

```bash
poetry run python -m app.dump_sql --out prod.sql   # portable schema + data, no pg_dump needed
poetry run python -m app.verify_dump prod.sql      # replay into a scratch DB, diff row counts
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
