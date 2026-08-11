from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import init_db, close_db
from app.routes import (
    health_router,
    models_router,
    datasets_router,
    tasks_router,
    results_router,
    leaderboard_router,
    stats_router,
    admin_router,
    content_router,
    auth_router,
    dataset_submissions_router,
    model_submissions_router,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield
    await close_db()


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

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(auth_router)
app.include_router(dataset_submissions_router)
app.include_router(model_submissions_router)
app.include_router(models_router)
app.include_router(datasets_router)
app.include_router(tasks_router)
app.include_router(results_router)
app.include_router(leaderboard_router)
app.include_router(stats_router)
app.include_router(admin_router)
app.include_router(content_router)

