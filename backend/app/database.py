import os
from pathlib import Path
from dotenv import load_dotenv
from tortoise import Tortoise

# Load local environment variables. Docker and deployed environments provide
# these through the process environment, while local commands use backend.env.
load_dotenv()
load_dotenv(Path(__file__).resolve().parents[2] / "backend.env")

DATABASE_URL = os.getenv("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/leaderboard")

TORTOISE_ORM = {
    "connections": {
        "default": DATABASE_URL
    },
    "apps": {
        "models": {
            "models": ["app.models.models", "aerich.models"],
            "default_connection": "default",
        }
    },
}

async def init_db() -> None:
    """Initialize Tortoise ORM connection and ensure all tables exist."""
    if Tortoise._inited:
        return
    await Tortoise.init(config=TORTOISE_ORM)
    # Generate any missing tables (safe=True means no-op if already exist)
    await Tortoise.generate_schemas(safe=True)

async def close_db() -> None:
    """Close Tortoise ORM connection."""
    if not Tortoise._inited:
        return
    await Tortoise.close_connections()

