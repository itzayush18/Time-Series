# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Monorepo for a time series model leaderboard platform. FastAPI + Tortoise ORM + PostgreSQL backend (`backend/`), Next.js 16 App Router frontend (`frontend/`). Deployed via `docker-compose.yml` (db + backend + frontend, images pulled from `ghcr.io/itzayush18/time-series/*`).

**`frontend/AGENTS.md` applies to all frontend work**: this is Next.js 16 + React 19, which has breaking changes from older versions. Read the relevant guide in `frontend/node_modules/next/dist/docs/` before writing frontend code rather than relying on memory.

## Commands

Backend (run from `backend/`, Python 3.12 — pyproject pins `>=3.12,<3.13`):

```bash
poetry install
poetry run uvicorn app.main:app --reload   # http://localhost:8000/docs
poetry run aerich upgrade                  # apply migrations
poetry run pytest                          # see "Known broken" below
poetry run pytest tests/test_api.py::test_name   # single test
poetry run python -m app.seed              # populate DB (tasks, metrics, users, settings, page content, papers)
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

`app/seed.py` is the one-shot populator for all of the above. It is **not** wired into app startup (`lifespan` only calls `init_db`/`close_db`), so it must be run manually against a fresh database. The README's claim of "auto-seeding on first start" is stale.

Content is authored through the admin panel (Tiptap editor → HTML). Incoming HTML is sanitized in `app/schemas/schemas.py` via `app/sanitize.py` (`nh3`) — keep that validator on any new field that accepts rich text.

### Auth and users

**One table, `users`, holds every account.** The `User` model has a `role` of `"user"` / `"admin"` / `"superadmin"`. There is no separate admin table — an older `AdminUser`/`admin_users` model was consolidated into this. `app/migrate_admin_to_users.py` performs that rename on an existing database; it is idempotent, and it aborts rather than guessing if both tables somehow contain data.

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

## Schema migrations

**The Aerich migration is stale — do not trust `aerich upgrade` on a fresh database.** `migrations/models/0_20260630021447_init.py` creates only `datasets`, `metrics`, `models`, `tasks`, `results` (plus `aerich`). It is missing `users`, `page_content`, `site_settings`, `research_papers`, `stored_files`, `dataset_audit_logs`, and every v2 column on `datasets` (`uuid`, `content`, `approval_status`, `license`, …).

What actually provisions the schema is `init_db()` calling `Tortoise.generate_schemas(safe=True)` on every startup, which creates any missing table from the current models. That is why the app works despite the stale migration.

The consequence to keep in mind: `generate_schemas` creates tables but **never ALTERs** them. A changed or renamed column on an existing table is silently ignored — the old shape persists until something explicitly migrates it. Renames therefore need a hand-written script (see `app/migrate_admin_to_users.py` for the pattern). Regenerating the Aerich baseline to match the current models is outstanding work.

In PostgreSQL, `ALTER TABLE ... RENAME TO` automatically carries every foreign key that references the table, so a table rename does not need per-column FK surgery.
