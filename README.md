# ⚡ Time Series Model Leaderboard & Evaluation Platform

A comprehensive, high-performance platform for managing, indexing, and ranking the performance of deep learning architectures on time series benchmarks (including forecasting, imputation, classification, and anomaly detection).

This repository is organized as a monorepo consisting of:
1. **Asynchronous Backend API**: A FastAPI backend utilizing **PostgreSQL** as the database, **Tortoise ORM** for query operations, and **Aerich** for database schema migrations.
2. **Premium Interactive Frontend**: A Next.js 16 (App Router) web application featuring visual analytics, LaTeX-rendered mathematical formulas (via KaTeX), a comprehensive educational guide, an interactive horizon simulator, and a searchable index of 274 landmark time series research papers.

---

## 🏛️ Repository Structure

The project consolidates code into clean, highly cohesive architecture layers:

```text
Time-Series/
├── backend/                  ← FastAPI backend package directory
│   ├── app/                  ← FastAPI backend application
│   │   ├── main.py           ← App entry point, lifespan hooks, and auto-seeding
│   │   ├── database.py       ← Tortoise ORM connection config
│   │   ├── models/           ← Database ORM models (models.py)
│   │   ├── schemas/          ← Pydantic schemas & validators (schemas.py)
│   │   ├── repositories/     ← Consolidated database query logic (repos.py)
│   │   ├── services/         ← Core business and scoring logic (services.py)
│   │   └── routes/           ← APIRouters (models, datasets, results, leaderboards)
│   ├── migrations/           ← Database schema migrations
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
Create a `.env` file in the `backend` directory and configure the database link:
```env
DATABASE_URL=postgres://postgres:postgres@localhost:5432/ts_leaderboard
```

#### 3. Initialize & Run Database Migrations
Aerich handles migrations. Run this command inside the `backend` directory to create and update database tables:
```bash
cd backend
poetry run aerich upgrade
```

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
