# ⚡ Time Series Model Leaderboard & Evaluation Platform

A comprehensive, high-performance platform for managing, indexing, and ranking the performance of deep learning architectures on time series benchmarks (including forecasting, imputation, classification, and anomaly detection).

This repository is organized as a monorepo consisting of:
1. **Asynchronous Backend API**: A FastAPI backend utilizing **PostgreSQL** as the database, **Tortoise ORM** for query operations, and **Aerich** for schema migrations. Missing tables are also auto-created from the models on startup.
2. **Premium Interactive Frontend**: A Next.js 16 (App Router) web application featuring visual analytics, LaTeX-rendered mathematical formulas (via KaTeX), a comprehensive educational guide, an interactive horizon simulator, and a searchable index of 274 landmark time series research papers.

---

## 🏛️ Repository Structure

The project consolidates code into clean, highly cohesive architecture layers:

```text
Time-Series/
├── backend/                  ← FastAPI backend package directory
│   ├── app/                  ← FastAPI backend application
│   │   ├── main.py           ← App entry point and lifespan hooks
│   │   ├── database.py       ← Tortoise ORM connection config
│   │   ├── models/           ← Database ORM models (models.py)
│   │   ├── schemas/          ← Pydantic schemas & validators (schemas.py)
│   │   ├── repositories/     ← Consolidated database query logic (repos.py)
│   │   ├── services/         ← Core business and scoring logic (services.py)
│   │   └── routes/           ← APIRouters (models, datasets, results, leaderboards)
│   ├── migrations/           ← Aerich schema migrations
│   ├── DEPLOY.md             ← Dump/restore a database into production
│   ├── tests/                ← Pytest test suite for backend API routers
│   ├── pyproject.toml        ← Poetry dependencies & project configuration
│   └── .env                  ← Backend environment variables configuration
├── frontend/                 ← Next.js frontend web application
│   ├── public/               ← Static assets
│   ├── src/
│   │   ├── app/              ← App Router pages
│   │   │   ├── page.tsx      ← Dashboard overview & charts
│   │   │   ├── guide/        ← Time series educational manual
│   │   │   ├── leaderboard/  ← Leaderboards (overall & task-specific)
│   │   │   ├── metrics/      ← LaTeX metrics glossary (KaTeX)
│   │   │   ├── papers/       ← Searchable database of 274 literature papers
│   │   │   └── globals.css   ← Stylesheet using Tailwind CSS v4 variables
│   │   ├── components/       ← Reusable UI (Sidebar layout, tables, charts)
│   │   └── services/         ← API connectors
│   └── .env                  ← Frontend environment variables configuration
```

---

## 💾 Database Schema

The backend database maps 5 key entities:

1. **Model**: Represents a machine learning architecture (e.g., `PatchTST`, `TimesNet`, `DLinear`).
2. **Dataset**: Represents a time series benchmark (e.g., `ETTh1`, `ECL`, `Weather`, `Traffic`, `Exchange`).
3. **Task**: Represents evaluation tasks (`long_term_forecasting`, `short_term_forecasting`, `imputation`, `classification`, `anomaly_detection`).
4. **Metric**: Holds evaluation metrics:
   - *Lower is better*: `MSE`, `MAE`, `SMAPE`, `MASE`, `OWA`.
   - *Higher is better*: `Accuracy`, `F1`, `Precision`, `Recall`.
5. **Result**: Links a Model, Dataset, Task, and Metric, tracking the evaluated `value` along with optional attributes like `lookback_window` and `prediction_horizon`.

---

## 🚀 Setup & Execution

### Backend API Setup

#### Prerequisites
- Python 3.11+
- [Poetry](https://python-poetry.org/)
- Running PostgreSQL database instance

#### 1. Install Dependencies
Navigate to the `backend` directory and install dependencies:
```bash
cd backend
poetry install
```

#### 2. Configure Environment Variables
Create a `.env` file in the `backend` directory:
```env
DATABASE_URL=postgres://postgres:postgres@localhost:5432/ts_leaderboard
# Required — the app refuses to start without it.
# Generate: python -c "import secrets; print(secrets.token_urlsafe(48))"
ADMIN_SECRET_KEY=<a-long-random-string>
# Comma-separated browser origins allowed to call the API.
CORS_ALLOW_ORIGINS=http://localhost:3000
```

#### 3. Create the Schema
`Tortoise.generate_schemas(safe=True)` runs on every startup and creates any
missing table, so an empty database is provisioned by just starting the API.
Populate it with content:
```bash
cd backend
poetry run python -m app.seed
```

Schema **changes** go through Aerich:
```bash
poetry run aerich migrate    # generate a migration from model changes
poetry run aerich upgrade    # apply pending migrations
```

To copy an existing database to another server, dump and restore it instead —
see [backend/DEPLOY.md](backend/DEPLOY.md).

#### 4. Run the API Server
Start the development server from the `backend` directory with live reload:
```bash
cd backend
poetry run uvicorn app.main:app --reload
```
Once running, the interactive API documentation is available at:
**[http://localhost:8000/docs](http://localhost:8000/docs)**

---

### Frontend Web Setup

#### Prerequisites
- Node.js 18+
- npm (Node Package Manager)

#### 1. Install Dependencies
Navigate to the `frontend` directory and install the packages:
```bash
cd frontend
npm install
```

#### 2. Configure Environment
By default, the frontend is configured to call the local FastAPI backend at `http://localhost:8000`.

#### 3. Run Frontend Development Server
```bash
npm run dev
```
Open your browser and navigate to:
👉 **[http://localhost:3000](http://localhost:3000)**

#### 4. Build Production Bundle
To compile and test static page generation:
```bash
npm run build
```

---

## 🚢 Production Server Deployment (Docker Compose)

Deploy the entire platform (PostgreSQL 17 database, FastAPI backend, and Next.js 16 frontend) to any cloud VPS, server, or container host using Docker Compose.

### Architecture Overview
- **Database (`db`)**: `postgres:17-alpine` storing all models, datasets, tasks, metrics, leaderboard results, and CMS pages in a named volume (`postgres_data`).
- **Backend API (`backend`)**: FastAPI running on Python 3.12, serving REST endpoints on port `8000`. Bind-mounts `./uploads` for user uploads and published datasets.
- **Frontend (`frontend`)**: Next.js 16 standalone production container serving the UI on port `3000`.

---

### Step 1: Export & Verify Database Locally

Export your local database into a single, clean SQL dump (`prod.sql`). The export tool generates the full schema and emits batched inserts in foreign-key order, resets table sequences, and includes all 16 tables (including M2M relation tables like `dataset_files`):

```bash
# Navigate to backend directory
cd backend

# Export clean database dump (includes DROP TABLE IF EXISTS for idempotent re-runs)
poetry run python -m app.dump_sql --clean --out prod.sql

# Verify the dump in a scratch database to ensure 0 mismatches
poetry run python -m app.verify_dump prod.sql
```

A verified `prod.sql` is also saved at the repository root.

---

### Step 2: Setup on the Remote Server

You can set up the server in either of two ways:

#### Option A: Clone the Repository on the Server (Recommended)
On your remote server:
```bash
# 1. Clone the repository (prod.sql database dump is included directly in the repo)
git clone https://github.com/itzayush18/Time-Series.git time-series
cd time-series

# 2. (Optional) If you have existing uploaded datasets on your local machine, copy them over:
# scp -r uploads/* user@your-server-ip:time-series/uploads/
```

#### Option B: Transfer Files Directly via rsync/scp
If you prefer not to clone via git, transfer the necessary files directly from your local machine:
```bash
rsync -avz --progress \
  docker-compose.yml \
  backend.env.example \
  prod.sql \
  uploads/ \
  user@your-server-ip:time-series/
```

---

### Step 3: Configure Environment Variables

On the server, create your production `backend.env` file from the example:

```bash
cd time-series
cp backend.env.example backend.env
nano backend.env   # or vim
```

Set the required environment keys:
```env
DATABASE_URL=postgres://postgres:postgres@db:5432/ts_leaderboard

# Generate with: python3 -c "import secrets; print(secrets.token_urlsafe(48))"
ADMIN_SECRET_KEY=your_generated_secret_key_here

# Allowed frontend origins (server IP or domain)
CORS_ALLOW_ORIGINS=http://your-server-ip:3000,https://your-domain.com

# Initial superadmin credentials
SUPERADMIN_USERNAME=superadmin
SUPERADMIN_PASSWORD=your_secure_password

# (Optional) Cloudflare R2 object storage credentials if syncing dataset corpus
R2_ACCOUNT_ID=
R2_BUCKET=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
```

---

### Step 4: Launch the Platform & Automatic Database Injection

`docker-compose.yml` mounts `./prod.sql` into PostgreSQL's `/docker-entrypoint-initdb.d/init.sql`.

When you run Docker Compose for the first time on a new server, PostgreSQL **automatically executes `prod.sql` on startup**—creating all 16 tables, restoring all 1,016 rows, research papers, benchmark results, and sequence IDs with zero manual intervention.

Simply start all services in detached mode:

```bash
# Run with published container images:
docker compose up -d

# OR if you wish to build the containers locally on the server:
docker compose up -d --build
```

Verify that all three services are running and healthy:
```bash
docker compose ps
```

You will see:
- `ts_leaderboard_db` (healthy, port 5432) — populated with your data
- `ts_leaderboard_backend` (healthy, port 8000)
- `ts_leaderboard_frontend` (running, port 3000)

---

### Step 5: (Optional) Manual Database Re-Injection

If you ever need to re-import, overwrite, or update the database on an existing container without wiping the Docker volume:

```bash
# Re-inject the SQL dump directly into the running database:
docker compose exec -T db psql -U postgres -d ts_leaderboard < prod.sql
```
*(Since `prod.sql` was generated with clean cascade statements, this cleanly replaces existing tables and data idempotently).*

---

### Step 6: Verify Deployment

- **Web Application**: Open `http://your-server-ip:3000` in your browser.
- **Backend Health Check**: `http://your-server-ip:8000/health` (should return `{"status":"healthy","database":"connected"}`).
- **Interactive API Documentation**: `http://your-server-ip:8000/docs`.

---

### 🔧 Managing & Operating the Server

#### Viewing Logs
```bash
# View all logs
docker compose logs -f

# View backend logs only
docker compose logs -f backend

# View database logs
docker compose logs -f db
```

#### Stopping & Restarting
```bash
# Restart a specific service
docker compose restart backend

# Stop all services (preserves database data volume)
docker compose down

# Start up again
docker compose up -d
```

#### Backing Up or Re-dumping Production Database
To take an updated backup directly on the server:
```bash
docker compose exec -T db pg_dump -U postgres ts_leaderboard > backup_$(date +%F).sql
```

#### Uploaded Files Persistence
User submissions and published datasets reside in `./uploads` on the host, which is bind-mounted to `/app/uploads` in the backend container. Upgrades and container re-creations will **never** overwrite or delete your uploaded datasets.

---

## 🎁 Zero-Config Showcasing (Auto-Seeding)

When starting the FastAPI backend for the first time, the database is **automatically pre-populated** with baseline benchmarks:
- **Default Tasks**: Forecasting, imputation, anomaly detection, and classification.
- **Seeded Metrics**: Standard indices (MSE, MAE, SMAPE, MASE, OWA, F1, Accuracy, etc.).
- **Pre-registered Models**: `PatchTST`, `TimesNET`, `DLinear`, and `Informer` are initialized.
- **Benchmark Datasets**: `ETTh1` and `Weather` are pre-registered.
- **Leaderboard Results**: Baseline forecasting, classification, and imputation scores are pre-seeded so you can interact with tables and charts immediately.

---

## 🎨 Frontend Features

- **Dynamic Interactive Dashboard**: Includes a summary of literature sizes and repository counts, alongside task distribution charts built using Recharts that dynamically align with task themes.
- **Collapsible Sidebar Layout**: Minimalist layout featuring a desktop-collapsible sidebar with transition animations. Clicking on the collapsed tasks icon automatically expands the panel to show sub-tasks.
- **LaTeX Math Glossary**: An interactive metrics manual using KaTeX to render clean, readable equations for metrics like MSE, MAE, SMAPE, MASE, and OWA (Overall Weighted Average).
- **Time Series Guide**: A comprehensive learning path outlining trend, seasonality, and autocorrelation, detailing task inputs/outputs (e.g. $X \in \mathbb{R}^{L \times D} \to \hat{Y} \in \mathbb{R}^{H \times D}$), use cases, and benchmark properties.
- **Interactive Horizon Simulator**: Allows developers to adjust lookback length ($L$) and forecast horizon ($H$) via sliders to visually see sequence cuts and obtain difficulty analyses and model recommendations.
- **Research Literature Database**: Searchable index containing **274 landmark time-series papers** compiled from top venues (ICLR, NeurIPS, AAAI, ICML, KDD, etc.) with quick-links to PDFs, source code, and key paper badges.

---

## 🧪 Testing

Automated tests check all routers and services against a separate database (`ts_leaderboard_test`) to ensure safe state changes. Run these inside the `backend` directory:
```bash
# Navigate to backend and run tests
cd backend
poetry run pytest
```
