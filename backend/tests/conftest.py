import os
import pytest
from tortoise import Tortoise

# Override DATABASE_URL to use the test database
os.environ["DATABASE_URL"] = "postgres://postgres:postgres@localhost:5432/ts_leaderboard_test"

from app.database import init_db, close_db
from app.models import Model, Dataset, Result, Task, Metric
from app.seed import seed_tasks_and_metrics

@pytest.fixture(autouse=True)
async def clean_database():
    """Initialize Tortoise, clean the database tables, and re-seed static values for each test case."""
    await init_db()
    
    from tortoise.connection import connections
    conn = connections.get("default")
    await conn.execute_query("DROP TABLE IF EXISTS results CASCADE;")
    await conn.execute_query("DROP TABLE IF EXISTS models CASCADE;")
    await conn.execute_query("DROP TABLE IF EXISTS datasets CASCADE;")
    await conn.execute_query("DROP TABLE IF EXISTS tasks CASCADE;")
    await conn.execute_query("DROP TABLE IF EXISTS metrics CASCADE;")
    await conn.execute_query("DROP TABLE IF EXISTS aerich CASCADE;")
    
    await Tortoise.generate_schemas()

    await Result.all().delete()
    await Model.all().delete()
    await Dataset.all().delete()
    await Task.all().delete()
    await Metric.all().delete()
    await seed_tasks_and_metrics()

    yield

    await close_db()
