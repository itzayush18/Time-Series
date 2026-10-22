import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import init_db, close_db
from app.auth import sync_superadmin_from_env
from app.routes import (
    evaluations_router,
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
    try:
        await sync_superadmin_from_env()
        yield
    finally:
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

# "*" with allow_credentials is invalid per the CORS spec and Starlette then
# echoes back whatever Origin asked, so set CORS_ALLOW_ORIGINS in production.
CORS_ALLOW_ORIGINS = [
    o.strip() for o in os.getenv(
        "CORS_ALLOW_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOW_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(evaluations_router)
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

