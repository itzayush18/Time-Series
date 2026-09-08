import os
import pytest
from tortoise import Tortoise

# Override DATABASE_URL to use the test database
os.environ["DATABASE_URL"] = "postgres://postgres:postgres@localhost:5432/ts_leaderboard_test"
# app.auth refuses to import without this; tests never issue real-world tokens.
os.environ.setdefault("ADMIN_SECRET_KEY", "test-only-secret")

from httpx import ASGITransport, AsyncClient

from app.database import init_db, close_db
from app.seed import seed_tasks_and_metrics

@pytest.fixture(autouse=True)
async def clean_database():
    """Initialize Tortoise, clean the database tables, and re-seed static values for each test case."""
    await init_db()

    from tortoise.connection import connections
    conn = connections.get("default")
    # Rebuilt from scratch rather than table-by-table: generate_schemas creates
    # tables but never ALTERs, so a new column on an existing table would never
    # reach the test database. The assert is the only thing between this and a
    # real one.
    db_name = os.environ["DATABASE_URL"].rsplit("/", 1)[-1]
    assert db_name.endswith("_test"), f"refusing to wipe non-test database {db_name!r}"
    await conn.execute_query("DROP SCHEMA public CASCADE;")
    await conn.execute_query("CREATE SCHEMA public;")

    await Tortoise.generate_schemas()
    await seed_tasks_and_metrics()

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
