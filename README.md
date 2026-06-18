# ⚡ Time Series Model Leaderboard API

An asynchronous FastAPI backend system for managing, indexing, and ranking the performance of machine learning models on time series benchmarks (e.g., forecasting, imputation, classification, and anomaly detection).

This project uses **PostgreSQL** as the database, **Tortoise ORM** as the async Object-Relational Mapper, and **Aerich** for database schema migrations.

---

## 🏛️ Architecture & Patterns (Simplified)

To keep the database and business logic extremely simple to showcase and explain, the codebase is consolidated into singular, high-cohesion files within each layer:

```text
app/
├── main.py             ← FastAPI app, lifespan setup, and auto-seeding
├── database.py         ← Tortoise ORM database configuration
├── models/
│   ├── __init__.py     ← Exports all ORM models
│   └── models.py       ← [Consolidated] All Tortoise ORM model declarations
├── schemas/
│   ├── __init__.py     ← Exports all Pydantic schemas
│   └── schemas.py      ← [Consolidated] All Pydantic v2 schemas
├── repositories/
│   ├── __init__.py     ← Exports all repositories
│   └── repos.py        ← [Consolidated] All database query logic
├── services/
│   ├── __init__.py     ← Exports all services
│   └── services.py     ← [Consolidated] All business logic
└── routes/             ← FastAPI APIRouters (models, datasets, results, etc.)
```

This ensures that developers only need to check **one file per layer** to understand the entire database structure, query operations, and business rules!

---

## 💾 Database Schema

The system tracks 5 main entities:

1. **Model**: A machine learning model (e.g., `PatchTST`, `Informer`, `DLinear`).
2. **Dataset**: A time series benchmark dataset (e.g., `ETTh1`, `Weather`, `Electricity`).
3. **Task**: Seeding categories like `long_term_forecasting`, `short_term_forecasting`, `imputation`, `anomaly_detection`, and `classification`.
4. **Metric**: Seeding metrics like `MSE`, `MAE`, `SMAPE` (lower is better) and `F1`, `Accuracy`, `Precision`, `Recall` (higher is better).
5. **Result**: Evaluated score `value` associating a Model, Dataset, Task, and Metric, with optional configuration parameters like `prediction_horizon` and `lookback_window`.

---

## 🎁 Zero-Config Showcasing (Auto-Seeding)

When you start the application, the database is **automatically pre-populated** with mock data:
- **Tasks & Metrics**: Full default categories (MSE, MAE, Accuracy, F1, etc.).
- **Models**: `PatchTST`, `Informer`, and `DLinear` are pre-registered.
- **Datasets**: `ETTh1` (Electricity) and `Weather` (Climate) are pre-registered.
- **Benchmark Results**: Seeded baseline results for forecasting (`MSE` on `ETTh1`) and classification (`Accuracy` on `Weather`).

This means you can instantly query the leaderboard endpoint and view live results without executing any manual registration steps first!

---

## 🚀 Setup & Execution

### Prerequisites
- Python 3.11+
- [Poetry](https://python-poetry.org/)
- Running PostgreSQL database instance

### 1. Install Dependencies
```bash
poetry install
```

### 2. Configure Environment Variables
Create a `.env` file in the root directory (one is already initialized for you) and configure the `DATABASE_URL`:
```env
DATABASE_URL=postgres://postgres:postgres@localhost:5432/ts_leaderboard
```

### 3. Initialize & Run Database Migrations
We use **Aerich** to manage schema migrations. Run the following command to apply migrations to your database:
```bash
# Run migrations to build the tables
poetry run aerich upgrade
```

### 4. Run the API Server
Start the development server with live reload:
```bash
poetry run uvicorn app.main:app --reload
```
Once started, the interactive API documentation (Swagger UI) is available at:
👉 **[http://localhost:8000/docs](http://localhost:8000/docs)**

---

## 🧪 Seeding & Test Suite

### Running Automated Tests
We use `pytest` and `httpx` to test all API routers and business services against a test database `ts_leaderboard_test` (automatically isolated from the showcase database):
```bash
poetry run pytest
```

---

## 📡 API Endpoints Summary

### 1. Health Check
* **GET** `/health`
  * Response: `{"status": "healthy"}`

### 2. Models
* **GET** `/models` - Lists all registered models.
* **POST** `/models` - Registers a new model.
  * Payload:
    ```json
    {
      "name": "PatchTST",
      "description": "An effective design of sub-series level patch representation for forecasting.",
      "paper_url": "https://arxiv.org/abs/2211.14730",
      "github_url": "https://github.com/yuqinie98/PatchTST"
    }
    ```

### 3. Datasets
* **GET** `/datasets` - Lists all datasets.
* **POST** `/datasets` - Registers a new dataset.
  * Payload:
    ```json
    {
      "name": "ETTh1",
      "domain": "Electricity",
      "description": "Electricity Transformer Temperature 1 hour interval.",
      "time_series_count": 7
    }
    ```

### 4. Tasks
* **GET** `/tasks` - Lists seeded tasks.

### 5. Results
* **POST** `/results` - Submits a new benchmark result.
  * Payload:
    ```json
    {
      "model_name": "PatchTST",
      "dataset_name": "ETTh1",
      "task_name": "long_term_forecasting",
      "metric_name": "MSE",
      "value": 0.354,
      "prediction_horizon": 96,
      "lookback_window": 512
    }
    ```

### 6. Leaderboard
* **GET** `/leaderboard` - Ranks models filtered by task, dataset, and metric.
  * Query Parameters: `?task=long_term_forecasting&dataset=ETTh1&metric=MSE`
  * Response:
    ```json
    [
      {
        "rank": 1,
        "model_name": "PatchTST",
        "score": 0.354,
        "dataset_name": "ETTh1",
        "prediction_horizon": 96,
        "lookback_window": 512
      }
    ]
    ```
