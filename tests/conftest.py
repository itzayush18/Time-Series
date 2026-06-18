import os
import pytest
from tortoise import Tortoise

# Override DATABASE_URL to use the test database
os.environ["DATABASE_URL"] = "postgres://postgres:postgres@localhost:5432/ts_leaderboard_test"

from app.database import init_db, close_db
from app.models import Model, Dataset, Result, Task, Metric
from app.main import seed_tasks_and_metrics

@pytest.fixture(autouse=True)
async def clean_database():
    """Initialize Tortoise, clean the database tables, and re-seed static values for each test case."""
    await init_db()
    await Tortoise.generate_schemas()

    await Result.all().delete()
    await Model.all().delete()
    await Dataset.all().delete()
    await Task.all().delete()
    await Metric.all().delete()
    await seed_tasks_and_metrics()

    yield

    await close_db()
