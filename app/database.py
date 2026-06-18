import os
from dotenv import load_dotenv
from tortoise import Tortoise

# Load environment variables from .env file
load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/ts_leaderboard")

TORTOISE_ORM = {
    "connections": {
        "default": DATABASE_URL
    },
    "apps": {
        "models": {
            "models": ["app.models", "aerich.models"],
            "default_connection": "default",
        }
    },
}

async def init_db() -> None:
    """Initialize Tortoise ORM connection."""
    if Tortoise._inited:
        return
    await Tortoise.init(config=TORTOISE_ORM)

async def close_db() -> None:
    """Close Tortoise ORM connection."""
    if not Tortoise._inited:
        return
    await Tortoise.close_connections()
