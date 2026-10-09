import os
from pathlib import Path
from dotenv import load_dotenv
from tortoise import Tortoise

# Load local environment variables. Docker and deployed environments provide
# these through the process environment, while local commands use backend.env.
load_dotenv(Path(__file__).resolve().parents[2] / "backend.env", override=False)

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("Set DATABASE_URL in backend.env or the process environment.")

TORTOISE_ORM = {
    "connections": {
        "default": DATABASE_URL
    },
    "apps": {
        "models": {
            "models": ["app.models.models"],
            "default_connection": "default",
        }
    },
}

async def init_db() -> None:
    """Connect to the database provisioned from prod.sql."""
    if Tortoise._inited:
        return
    await Tortoise.init(config=TORTOISE_ORM)

async def close_db() -> None:
    """Close Tortoise ORM connection."""
    if not Tortoise._inited:
        return
    await Tortoise.close_connections()

