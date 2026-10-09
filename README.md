# Time Series Leaderboard

A platform for comparing time series models across **forecasting, imputation, classification and anomaly detection**. Built with Next.js 16, FastAPI and PostgreSQL, with a separate GPU worker reproducing supported scripts from a pinned [Time-Series-Library](https://github.com/thuml/Time-Series-Library) checkout.

[Setup](#local-setup) · [Database](#database-workflow) · [Deployment](#docker-deployment) · [Benchmarks](#gpu-worker) · [Checks](#development-checks)

## Architecture

```mermaid
flowchart LR
    Browser([Browser])

    subgraph Web["Website · CPU server"]
        UI["Next.js frontend"]
        API["FastAPI backend"]
        DB[("PostgreSQL<br/>catalogue · results · accounts · content")]
        Files[("Persistent uploads<br/>user datasets and models")]
        UI <-->|HTTP / JSON| API
        API <--> DB
        API <--> Files
    end

    R2[("Private Cloudflare R2<br/>benchmark dataset corpus")]

    subgraph Compute["Evaluation · GPU server"]
        Cache[("SSD / NVMe dataset cache")]
        Worker["Pinned TSL runner<br/>logs · metrics · provenance"]
        Cache --> Worker
    end

    Browser --> UI
    R2 -->|verified downloads| Cache
    Worker -->|authenticated result upload| API

    classDef app fill:#eff6ff,stroke:#2563eb,color:#172554
    classDef storage fill:#ecfdf5,stroke:#059669,color:#064e3b
    classDef compute fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95
    class UI,API app
    class DB,Files,R2,Cache storage
    class Worker compute
```

The website reads stored results; evaluation runs separately. User proposals already support uploads and admin review. Automatic evaluation of submitted code is future work.

| Directory | Responsibility |
| --- | --- |
| [`backend/app/`](backend/app/) | API, authentication, storage and database commands |
| [`frontend/src/`](frontend/src/) | Pages, components and API client |
| [`benchmark/`](benchmark/) | Evaluation commands and protocol |
| `benchmark/tsl/` | Upstream TSL Git submodule |
| `prod.sql`, uploads, environment files | Private runtime data; transfer separately from source |

Backend request flow: **routes → services → repositories → ORM models**. Pydantic schemas validate requests and responses. Task metrics, guide content and site settings are database-backed.

## Local setup

Install **Python 3.12, uv, Node.js 22, npm and PostgreSQL**, including `psql` and `pg_dump` on your PATH. PostgreSQL 17 matches Docker; native dumps require a matching-major export client and the same or a newer destination server.

1. Copy `backend.env.example` to root `backend.env` and obtain the private root `prod.sql`.
2. Set `DATABASE_URL` to your local database and generate `ADMIN_SECRET_KEY` with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
3. Optionally set `SUPERADMIN_USERNAME`, `SUPERADMIN_PASSWORD` and `SUPERADMIN_EMAIL`. API startup creates the account or updates an existing superadmin's password. The password follows the signup policy; an empty value leaves accounts unchanged. Email is used only for creation. While configured, the environment password is reapplied on restart.

From `backend/`, seed **once into a new or empty database**, then start the API:

```sh
uv sync --frozen
uv run python -m app.db seed
uv run uvicorn app.main:app --reload
```

In another terminal, from `frontend/`:

```sh
npm ci
npm run dev
```

**Website:** http://localhost:3000 · **API docs:** http://localhost:8000/docs

The backend reads root `backend.env`; process variables take precedence. The frontend uses `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`). API startup connects to the restored schema and optionally provisions the superadmin; schema/catalogue changes come from SQL during development.

## Database workflow

Run from `backend/`. All commands default to root `prod.sql` and `DATABASE_URL`:

```sh
uv run python -m app.db export
uv run python -m app.db verify --compare
```

Export saves schema, rows, constraints and sequence state, replacing the snapshot only after success. Verification restores into a disposable database, checks constraints and compares every row, schema object and sequence. It needs database-creation permission; pause writes during comparison. Export after changing content or environment-managed credentials.

To move servers, set `RESTORE_DATABASE_URL` to a fresh destination:

```sh
uv run python -m app.db seed --database-url-env RESTORE_DATABASE_URL
uv run python -m app.db verify --compare --database-url-env RESTORE_DATABASE_URL
```

Use `restore` instead of `seed` when the empty database already exists and your account cannot create databases. Restore refuses populated targets and uses one transaction. Use `--pg-bin /path/to/postgresql/bin` to select client binaries, or `--help` for options. For an existing deployment, restore into a new database, verify it and switch the API connection.

SQL contains private account/submission data and excludes source ownership/privileges. Back up local uploads and R2 objects separately, preserving their paths. Development has no migration files; introduce migrations before persistent server schema changes.

## Docker deployment

Transfer `prod.sql`, `backend.env` and required `uploads/` to the server. Set:

- `DATABASE_URL` with host `db`, and a matching `POSTGRES_PASSWORD` in the deployment environment.
- A production `ADMIN_SECRET_KEY` and actual frontend origins in `CORS_ALLOW_ORIGINS`.
- `NEXT_PUBLIC_API_URL` to your browser-accessible API address **at frontend build time**. Published images use the GitHub repository variable with that name.

```sh
docker compose up -d --build
docker compose ps
```

For published images, use `docker compose pull` followed by `docker compose up -d`. PostgreSQL imports `prod.sql` only on a fresh volume. Replacing the SQL file does not update an existing database. Database data persists in `postgres_data`; uploads mount from host `./uploads`. `docker compose down --volumes` deletes database data.

Export the container database without shell redirection:

```sh
docker compose exec db pg_dump -U postgres -d ts_leaderboard --no-owner --no-privileges --no-tablespaces --file=/tmp/leaderboard.sql
docker compose cp db:/tmp/leaderboard.sql ./prod.sql
docker compose exec db rm /tmp/leaderboard.sql
```

Use PostgreSQL clients in the `db` container for maintenance; the API image contains application dependencies.

## GPU worker

Run training on an allocated GPU machine. Keep the API and PostgreSQL on the CPU server, and cache R2 datasets on the worker's SSD/NVMe. Use scheduler-assigned GPUs on college clusters.

The [protocol](benchmark/protocol.json) pins TSL commit `4e938a1767106324dd753b2a44832bf870a0252e` and seed `2021`. Coverage comes from supported upstream scripts. Unsupported scripts, zero-shot and augmentation need separate handling.

| Task | Metrics | Primary metric |
| --- | --- | --- |
| Long-term forecasting | MSE, MAE | MSE |
| Short-term forecasting | SMAPE, MASE, OWA | SMAPE |
| Imputation | MSE, MAE | MSE |
| Classification | Accuracy | Accuracy |
| Anomaly detection | F1, Precision, Recall | F1 |

On the GPU machine, initialize `benchmark/tsl`, install an administrator-approved CUDA/PyTorch build and install `benchmark/requirements.txt` in a separate environment. Private root `benchmark.env` supplies `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, optional `R2_ENDPOINT`, `API_URL` and `BENCHMARK_API_TOKEN`. Workers load this file only; uploads currently require an admin token.

From repository root:

```sh
# Laptop-safe coverage inspection; no training or dataset access.
python benchmark/run_benchmark.py --plan

# GPU machine only.
git submodule update --init benchmark/tsl
python -m pip install -r benchmark/requirements.txt
python benchmark/download_datasets.py
python benchmark/run_benchmark.py --verify
python benchmark/run_benchmark.py --tasks long_term --models TimesNet --datasets ETTh1
python benchmark/upload_results.py --dry_run
python benchmark/upload_results.py
```

Runs record dataset/script hashes, settings, environment, logs and checkpoints under `benchmark/results/`. Successful runs resume by experiment identity; only successful results with complete provenance upload. Concurrent workers need separate checkouts and output directories.

To upload a local corpus to R2 and link existing catalogue rows, run `uv run python -m app.r2_sync --source /path/to/datasets --dry-run` from `backend/`; inspect the plan, then omit `--dry-run` to sync. This command uses `backend.env`.

**Current limitations:** historical rows without provenance are legacy results; database verification does not establish benchmark correctness. Ranking views still need experiment filters and consistent coverage. The overall score uses a provisional normalization. Submitted models require a future isolated evaluation queue.

## Development checks

From `backend/`: `uv run pytest`. API tests rebuild only `ts_leaderboard_test`; create that disposable database first. From `frontend/`: `npm run lint` and `npm run build`. From root, with worker test dependencies installed: `python -m pytest benchmark/tests` (fixtures only; no training).

Repository instructions: [`AGENTS.md`](AGENTS.md) and [`frontend/AGENTS.md`](frontend/AGENTS.md).
