from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import init_db, close_db
from app.repositories import (
    TaskRepository,
    MetricRepository,
    ModelRepository,
    DatasetRepository,
    ResultRepository,
)
from app.schemas import ModelCreate, DatasetCreate
from app.routes import (
    health_router,
    models_router,
    datasets_router,
    tasks_router,
    results_router,
    leaderboard_router,
)

async def seed_tasks_and_metrics() -> None:
    """Pre-populate the database with the core tasks and metrics choices."""
    # Seed Tasks
    tasks_to_seed = {
        "long_term_forecasting": "Predicting values over a long time horizon.",
        "short_term_forecasting": "Predicting values over a short time horizon.",
        "imputation": "Reconstructing missing values in time series.",
        "anomaly_detection": "Identifying outlier events or sequences.",
        "classification": "Categorizing time series curves into classes.",
    }
    for name, desc in tasks_to_seed.items():
        await TaskRepository.create_if_not_exists(name=name, description=desc)

    # Seed Metrics
    metrics_to_seed = {
        "MSE": False,
        "MAE": False,
        "SMAPE": False,
        "F1": True,
        "Accuracy": True,
        "Precision": True,
        "Recall": True,
        "MASE": False,
        "OWA": False
    }
    for name, higher_is_better in metrics_to_seed.items():
        await MetricRepository.create_if_not_exists(name=name, higher_is_better=higher_is_better)

async def seed_mock_data() -> None:
    """Seed models, datasets, and benchmark results for showcasing."""
    # Seed Models
    models_to_seed = {
        "TimesNET": ModelCreate(
            name="TimesNET",
            description="Temporal 2D-Variation Modeling for General Time Series Analysis.",
            paper_url="https://arxiv.org/abs/2210.02186",
            github_url="https://github.com/thuml/Time-Series-Library"
        ),
        "PatchTST": ModelCreate(
            name="PatchTST",
            description="Channel-independence patch-based transformer.",
            paper_url="https://arxiv.org/abs/2211.14730",
            github_url="https://github.com/yuqinie98/PatchTST"
        ),
        "Informer": ModelCreate(
            name="Informer",
            description="Efficient transformer variant with ProbSparse attention.",
            paper_url="https://arxiv.org/abs/2012.07436",
            github_url="https://github.com/zhouhaoyi/Informer2020"
        ),
        "DLinear": ModelCreate(
            name="DLinear",
            description="Simple linear decomposition model.",
            paper_url="https://arxiv.org/abs/2205.13504",
            github_url="https://github.com/cure-lab/LTSF-Linear"
        )
    }
    models = {}
    for name, model_in in models_to_seed.items():
        m = await ModelRepository.get_by_name(name)
        if not m:
            m = await ModelRepository.create(model_in)
        models[name] = m

    # Seed Datasets
    datasets_to_seed = {
        "ETTh1": DatasetCreate(
            name="ETTh1",
            domain="Electricity",
            description="Electricity Transformer Temperature (1h)",
            time_series_count=7
        ),
        "Weather": DatasetCreate(
            name="Weather",
            domain="Climate",
            description="Local weather attributes",
            time_series_count=21
        )
    }
    datasets = {}
    for name, ds_in in datasets_to_seed.items():
        d = await DatasetRepository.get_by_name(name)
        if not d:
            d = await DatasetRepository.create(ds_in)
        datasets[name] = d

    # Seed Sample Results (only if no results exist)
    lt_task = await TaskRepository.get_by_name("long_term_forecasting")
    class_task = await TaskRepository.get_by_name("classification")
    mse_metric = await MetricRepository.get_by_name("MSE")
    acc_metric = await MetricRepository.get_by_name("Accuracy")
    etth1_ds = datasets["ETTh1"]
    weather_ds = datasets["Weather"]

    if lt_task and class_task and mse_metric and acc_metric:
        from app.models.models import Result as ORMResult
        cnt = await ORMResult.all().count()
        if cnt == 0:
            # Add long-term forecasting MSE results
            await ResultRepository.create(
                model_id=models["PatchTST"].id,
                dataset_id=etth1_ds.id,
                task_id=lt_task.id,
                metric_id=mse_metric.id,
                value=0.354,
                prediction_horizon=96,
                lookback_window=512
            )
            await ResultRepository.create(
                model_id=models["DLinear"].id,
                dataset_id=etth1_ds.id,
                task_id=lt_task.id,
                metric_id=mse_metric.id,
                value=0.382,
                prediction_horizon=96,
                lookback_window=512
            )
            await ResultRepository.create(
                model_id=models["Informer"].id,
                dataset_id=etth1_ds.id,
                task_id=lt_task.id,
                metric_id=mse_metric.id,
                value=0.418,
                prediction_horizon=96,
                lookback_window=512
            )

            # Add classification Accuracy results
            await ResultRepository.create(
                model_id=models["PatchTST"].id,
                dataset_id=weather_ds.id,
                task_id=class_task.id,
                metric_id=acc_metric.id,
                value=0.885
            )
            await ResultRepository.create(
                model_id=models["Informer"].id,
                dataset_id=weather_ds.id,
                task_id=class_task.id,
                metric_id=acc_metric.id,
                value=0.843
            )
            await ResultRepository.create(
                model_id=models["DLinear"].id,
                dataset_id=weather_ds.id,
                task_id=class_task.id,
                metric_id=acc_metric.id,
                value=0.812
            )

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize connection to DB
    await init_db()
    # Seed tasks and metrics choices
    await seed_tasks_and_metrics()
    # Seed models, datasets, results for showcase
    await seed_mock_data()
    yield
    # Close connections on shutdown
    await close_db()

# Premium design: detailed description and custom theme title
app = FastAPI(
    title="⚡ Time Series Model Leaderboard API",
    description=(
        "An asynchronous backend system for tracking, ranking, and indexing the performance "
        "of Time Series forecasting, classification, imputation, and anomaly detection models. "
        "\n\nBuilt with FastAPI, Tortoise ORM, and PostgreSQL."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# Enable CORS for frontend flexibility
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Routers
app.include_router(health_router)
app.include_router(models_router)
app.include_router(datasets_router)
app.include_router(tasks_router)
app.include_router(results_router)
app.include_router(leaderboard_router)
