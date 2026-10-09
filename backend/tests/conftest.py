import os
import pytest
from tortoise import Tortoise

# Override DATABASE_URL to use the test database
os.environ["DATABASE_URL"] = "postgres://postgres:postgres@localhost:5432/ts_leaderboard_test"
# app.auth refuses to import without this; tests never issue real-world tokens.
os.environ.setdefault("ADMIN_SECRET_KEY", "test-only-secret")

from app.database import init_db, close_db
from app.models.models import Metric, Task, TaskMetric


TEST_TASK_METRICS = {
    "long_term_forecasting": ["MSE", "MAE"],
    "short_term_forecasting": ["SMAPE", "OWA", "MASE"],
    "imputation": ["MSE", "MAE"],
    "classification": ["Accuracy"],
    "anomaly_detection": ["F1", "Precision", "Recall"],
}

@pytest.fixture(autouse=True)
async def clean_database():
    """Rebuild only the test database and add minimal task/metric fixtures."""
    db_name = os.environ["DATABASE_URL"].rsplit("/", 1)[-1]
    assert db_name.endswith("_test"), f"refusing to wipe non-test database {db_name!r}"
    await init_db()

    from tortoise.connection import connections
    conn = connections.get("default")
    # Rebuilt from scratch rather than table-by-table: generate_schemas creates
    # tables but never ALTERs, so a new column on an existing table would never
    # reach the test database. The assert is the only thing between this and a
    # real one.
    await conn.execute_query("DROP SCHEMA public CASCADE;")
    await conn.execute_query("CREATE SCHEMA public;")

    await Tortoise.generate_schemas()
    metrics = {}
    for names in TEST_TASK_METRICS.values():
        for name in names:
            if name not in metrics:
                metrics[name] = await Metric.create(
                    name=name, higher_is_better=name in {"Accuracy", "F1", "Precision", "Recall"}
                )
    for name, names in TEST_TASK_METRICS.items():
        task = await Task.create(name=name)
        for order, metric_name in enumerate(names):
            await TaskMetric.create(
                task=task, metric=metrics[metric_name], is_primary=order == 0, sort_order=order
            )

    yield

    await close_db()


@pytest.fixture
async def admin_headers():
    """Authorization header for a superadmin.

    /models, /datasets and /results are admin-only writes, so the catalogue tests
    need a real token rather than posting anonymously.
    """
    from app.auth import create_access_token, hash_password
    from app.models.models import User

    user = await User.get_or_none(username="test-admin")
    if not user:
        user = await User.create(
            username="test-admin",
            password_hash=hash_password("test-admin-password"),
            role="superadmin",
            is_active=True,
        )
    token = create_access_token(data={"sub": user.username, "role": user.role})
    yield {"Authorization": f"Bearer {token}"}
    await user.delete()
