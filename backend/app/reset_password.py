"""
Utility script to reset or synchronize the superadmin password in the database
from environment variables (backend.env / SUPERADMIN_PASSWORD).

Usage:
    cd backend
    uv run python -m app.reset_password
    # or
    python -m app.reset_password
"""
import os
import asyncio
from app.database import init_db, close_db
from app.models.models import User
from app.auth import hash_password


async def reset_superadmin_password() -> None:
    await init_db()
    username = os.getenv("SUPERADMIN_USERNAME", "superadmin")
    password = os.getenv("SUPERADMIN_PASSWORD", "zdDxf_Die3AdoORAHuTiJgBmWlEgzEE1")
    email = os.getenv("SUPERADMIN_EMAIL", "superadmin@localhost")

    user = await User.get_or_none(username=username)
    if not user:
        user = await User.create(
            username=username,
            password_hash=hash_password(password),
            role="superadmin",
            full_name="Platform Superadmin",
            email=email,
            education="N/A",
        )
        print(f"[OK] Created superadmin '{username}' with password from environment.")
    else:
        user.password_hash = hash_password(password)
        user.role = "superadmin"
        await user.save()
        print(f"[OK] Synchronized superadmin '{username}' password in database to match environment.")

    await close_db()


if __name__ == "__main__":
    asyncio.run(reset_superadmin_password())
