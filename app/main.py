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
            github_url="https://github.com/thuml/Time-Series-Library",
            publication_year=2022,
            paper_title="TimesNet: Temporal 2D-Variation Modeling for General Time Series Analysis"
        ),
        "PatchTST": ModelCreate(
            name="PatchTST",
            description="Channel-independence patch-based transformer.",
            paper_url="https://arxiv.org/abs/2211.14730",
            github_url="https://github.com/yuqinie98/PatchTST",
            publication_year=2022,
            paper_title="A Time Series is Worth 64 Words: Long-term Forecasting with Transformers"
        ),
        "Informer": ModelCreate(
            name="Informer",
            description="Efficient transformer variant with ProbSparse attention.",
            paper_url="https://arxiv.org/abs/2012.07436",
            github_url="https://github.com/zhouhaoyi/Informer2020",
            publication_year=2020,
            paper_title="Informer: Beyond Efficient Transformer for Long-Sequence Time-Series Forecasting"
        ),
        "DLinear": ModelCreate(
            name="DLinear",
            description="Simple linear decomposition model.",
            paper_url="https://arxiv.org/abs/2205.13504",
            github_url="https://github.com/cure-lab/LTSF-Linear",
            publication_year=2022,
            paper_title="Are Transformers Effective for Time Series Forecasting?"
        )
    }
    models = {}
    for name, model_in in models_to_seed.items():
        m = await ModelRepository.get_by_name(name)
        if not m:
            m = await ModelRepository.create(model_in)
        else:
            # Force update of new fields for existing models
            from app.models.models import Model as ORMModel
            orm_m = await ORMModel.filter(name=name).first()
            if orm_m:
                orm_m.publication_year = model_in.publication_year
                orm_m.paper_title = model_in.paper_title
                await orm_m.save()
            m = await ModelRepository.get_by_name(name)
        models[name] = m

    # Seed Datasets
    datasets_to_seed = {
        "ETTh1": DatasetCreate(
            name="ETTh1",
            domain="Electricity",
            description="Electricity Transformer Temperature (1h)",
            time_series_count=7,
            frequency="Hourly",
            variables_count=7
        ),
        "Weather": DatasetCreate(
            name="Weather",
            domain="Weather",
            description="Weather dataset containing 21 meteorological features.",
            time_series_count=21,
            frequency="10 min",
            variables_count=21
        ),
        "ECL": DatasetCreate(
            name="ECL",
            domain="Electricity",
            description="Electricity Consumption Load dataset.",
            time_series_count=321,
            frequency="15 min",
            variables_count=321
        )
    }
    datasets = {}
    for name, ds_in in datasets_to_seed.items():
        d = await DatasetRepository.get_by_name(name)
        if not d:
            d = await DatasetRepository.create(ds_in)
        else:
            # Force update of new fields for existing datasets
            from app.models.models import Dataset as ORMDataset
            orm_d = await ORMDataset.filter(name=name).first()
            if orm_d:
                orm_d.frequency = ds_in.frequency
                orm_d.variables_count = ds_in.variables_count
                await orm_d.save()
            d = await DatasetRepository.get_by_name(name)
        datasets[name] = d

    # Seed Sample Results (only if no results exist)
    from app.models.models import Result as ORMResult
    cnt = await ORMResult.all().count()
    if cnt == 0:
        tasks = {t: await TaskRepository.get_by_name(t) for t in [
            "long_term_forecasting", "short_term_forecasting", "imputation", "classification", "anomaly_detection"
        ]}
        metrics = {m: await MetricRepository.get_by_name(m) for m in [
            "MSE", "MAE", "SMAPE", "MASE", "Accuracy", "F1", "Precision", "Recall", "OWA"
        ]}

        # (model, dataset, task, metric, value, horizon, lookback)
        results_data = [
            # Long-Term Forecasting (ETTh1)
            ("PatchTST", "ETTh1", "long_term_forecasting", "MSE", 0.354, 96, 512),
            ("PatchTST", "ETTh1", "long_term_forecasting", "MAE", 0.395, 96, 512),
            ("TimesNET", "ETTh1", "long_term_forecasting", "MSE", 0.372, 96, 512),
            ("TimesNET", "ETTh1", "long_term_forecasting", "MAE", 0.412, 96, 512),
            ("DLinear", "ETTh1", "long_term_forecasting", "MSE", 0.382, 96, 512),
            ("DLinear", "ETTh1", "long_term_forecasting", "MAE", 0.428, 96, 512),
            ("Informer", "ETTh1", "long_term_forecasting", "MSE", 0.418, 96, 512),
            ("Informer", "ETTh1", "long_term_forecasting", "MAE", 0.453, 96, 512),

            # Long-Term Forecasting (Weather)
            ("PatchTST", "Weather", "long_term_forecasting", "MSE", 0.228, 96, 512),
            ("PatchTST", "Weather", "long_term_forecasting", "MAE", 0.276, 96, 512),
            ("TimesNET", "Weather", "long_term_forecasting", "MSE", 0.245, 96, 512),
            ("TimesNET", "Weather", "long_term_forecasting", "MAE", 0.298, 96, 512),
            ("DLinear", "Weather", "long_term_forecasting", "MSE", 0.258, 96, 512),
            ("DLinear", "Weather", "long_term_forecasting", "MAE", 0.312, 96, 512),
            ("Informer", "Weather", "long_term_forecasting", "MSE", 0.315, 96, 512),
            ("Informer", "Weather", "long_term_forecasting", "MAE", 0.365, 96, 512),

            # Long-Term Forecasting (ECL)
            ("PatchTST", "ECL", "long_term_forecasting", "MSE", 0.185, 96, 512),
            ("PatchTST", "ECL", "long_term_forecasting", "MAE", 0.242, 96, 512),
            ("TimesNET", "ECL", "long_term_forecasting", "MSE", 0.198, 96, 512),
            ("TimesNET", "ECL", "long_term_forecasting", "MAE", 0.265, 96, 512),
            ("DLinear", "ECL", "long_term_forecasting", "MSE", 0.212, 96, 512),
            ("DLinear", "ECL", "long_term_forecasting", "MAE", 0.285, 96, 512),
            ("Informer", "ECL", "long_term_forecasting", "MSE", 0.274, 96, 512),
            ("Informer", "ECL", "long_term_forecasting", "MAE", 0.332, 96, 512),

            # Short-Term Forecasting (ETTh1)
            ("PatchTST", "ETTh1", "short_term_forecasting", "SMAPE", 0.115, 24, 96),
            ("PatchTST", "ETTh1", "short_term_forecasting", "MASE", 0.885, 24, 96),
            ("PatchTST", "ETTh1", "short_term_forecasting", "OWA", 0.812, 24, 96),
            ("TimesNET", "ETTh1", "short_term_forecasting", "SMAPE", 0.125, 24, 96),
            ("TimesNET", "ETTh1", "short_term_forecasting", "MASE", 0.912, 24, 96),
            ("TimesNET", "ETTh1", "short_term_forecasting", "OWA", 0.835, 24, 96),
            ("DLinear", "ETTh1", "short_term_forecasting", "SMAPE", 0.138, 24, 96),
            ("DLinear", "ETTh1", "short_term_forecasting", "MASE", 0.942, 24, 96),
            ("DLinear", "ETTh1", "short_term_forecasting", "OWA", 0.865, 24, 96),
            ("Informer", "ETTh1", "short_term_forecasting", "SMAPE", 0.158, 24, 96),
            ("Informer", "ETTh1", "short_term_forecasting", "MASE", 1.054, 24, 96),
            ("Informer", "ETTh1", "short_term_forecasting", "OWA", 0.958, 24, 96),

            # Short-Term Forecasting (Weather)
            ("PatchTST", "Weather", "short_term_forecasting", "SMAPE", 0.088, 24, 96),
            ("PatchTST", "Weather", "short_term_forecasting", "MASE", 0.712, 24, 96),
            ("PatchTST", "Weather", "short_term_forecasting", "OWA", 0.745, 24, 96),
            ("TimesNET", "Weather", "short_term_forecasting", "SMAPE", 0.095, 24, 96),
            ("TimesNET", "Weather", "short_term_forecasting", "MASE", 0.756, 24, 96),
            ("TimesNET", "Weather", "short_term_forecasting", "OWA", 0.782, 24, 96),
            ("DLinear", "Weather", "short_term_forecasting", "SMAPE", 0.105, 24, 96),
            ("DLinear", "Weather", "short_term_forecasting", "MASE", 0.812, 24, 96),
            ("DLinear", "Weather", "short_term_forecasting", "OWA", 0.834, 24, 96),
            ("Informer", "Weather", "short_term_forecasting", "SMAPE", 0.128, 24, 96),
            ("Informer", "Weather", "short_term_forecasting", "MASE", 0.945, 24, 96),
            ("Informer", "Weather", "short_term_forecasting", "OWA", 0.962, 24, 96),

            # Imputation (ETTh1)
            ("PatchTST", "ETTh1", "imputation", "MSE", 0.225, None, None),
            ("PatchTST", "ETTh1", "imputation", "MAE", 0.295, None, None),
            ("TimesNET", "ETTh1", "imputation", "MSE", 0.243, None, None),
            ("TimesNET", "ETTh1", "imputation", "MAE", 0.312, None, None),
            ("DLinear", "ETTh1", "imputation", "MSE", 0.268, None, None),
            ("DLinear", "ETTh1", "imputation", "MAE", 0.335, None, None),
            ("Informer", "ETTh1", "imputation", "MSE", 0.315, None, None),
            ("Informer", "ETTh1", "imputation", "MAE", 0.382, None, None),

            # Imputation (Weather)
            ("PatchTST", "Weather", "imputation", "MSE", 0.168, None, None),
            ("PatchTST", "Weather", "imputation", "MAE", 0.208, None, None),
            ("TimesNET", "Weather", "imputation", "MSE", 0.185, None, None),
            ("TimesNET", "Weather", "imputation", "MAE", 0.224, None, None),
            ("DLinear", "Weather", "imputation", "MSE", 0.205, None, None),
            ("DLinear", "Weather", "imputation", "MAE", 0.248, None, None),
            ("Informer", "Weather", "imputation", "MSE", 0.264, None, None),
            ("Informer", "Weather", "imputation", "MAE", 0.312, None, None),

            # Classification (ECL)
            ("PatchTST", "ECL", "classification", "Accuracy", 0.885, None, None),
            ("TimesNET", "ECL", "classification", "Accuracy", 0.865, None, None),
            ("Informer", "ECL", "classification", "Accuracy", 0.843, None, None),
            ("DLinear", "ECL", "classification", "Accuracy", 0.812, None, None),

            # Anomaly Detection (ETTh1)
            ("PatchTST", "ETTh1", "anomaly_detection", "F1", 0.852, None, None),
            ("PatchTST", "ETTh1", "anomaly_detection", "Precision", 0.865, None, None),
            ("PatchTST", "ETTh1", "anomaly_detection", "Recall", 0.840, None, None),
            
            ("TimesNET", "ETTh1", "anomaly_detection", "F1", 0.835, None, None),
            ("TimesNET", "ETTh1", "anomaly_detection", "Precision", 0.842, None, None),
            ("TimesNET", "ETTh1", "anomaly_detection", "Recall", 0.828, None, None),

            ("Informer", "ETTh1", "anomaly_detection", "F1", 0.805, None, None),
            ("Informer", "ETTh1", "anomaly_detection", "Precision", 0.815, None, None),
            ("Informer", "ETTh1", "anomaly_detection", "Recall", 0.795, None, None),

            ("DLinear", "ETTh1", "anomaly_detection", "F1", 0.785, None, None),
            ("DLinear", "ETTh1", "anomaly_detection", "Precision", 0.792, None, None),
            ("DLinear", "ETTh1", "anomaly_detection", "Recall", 0.778, None, None),

            # Anomaly Detection (Weather)
            ("PatchTST", "Weather", "anomaly_detection", "F1", 0.812, None, None),
            ("PatchTST", "Weather", "anomaly_detection", "Precision", 0.835, None, None),
            ("PatchTST", "Weather", "anomaly_detection", "Recall", 0.790, None, None),

            ("TimesNET", "Weather", "anomaly_detection", "F1", 0.795, None, None),
            ("TimesNET", "Weather", "anomaly_detection", "Precision", 0.812, None, None),
            ("TimesNET", "Weather", "anomaly_detection", "Recall", 0.779, None, None),

            ("Informer", "Weather", "anomaly_detection", "F1", 0.765, None, None),
            ("Informer", "Weather", "anomaly_detection", "Precision", 0.778, None, None),
            ("Informer", "Weather", "anomaly_detection", "Recall", 0.753, None, None),

            ("DLinear", "Weather", "anomaly_detection", "F1", 0.742, None, None),
            ("DLinear", "Weather", "anomaly_detection", "Precision", 0.758, None, None),
            ("DLinear", "Weather", "anomaly_detection", "Recall", 0.727, None, None),
        ]

        for m_name, ds_name, t_name, met_name, val, horizon, lookback in results_data:
            m_orm = models[m_name]
            ds_orm = datasets[ds_name]
            t_orm = tasks[t_name]
            met_orm = metrics[met_name]
            if m_orm and ds_orm and t_orm and met_orm:
                await ResultRepository.create(
                    model_id=m_orm.id,
                    dataset_id=ds_orm.id,
                    task_id=t_orm.id,
                    metric_id=met_orm.id,
                    value=val,
                    prediction_horizon=horizon,
                    lookback_window=lookback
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
