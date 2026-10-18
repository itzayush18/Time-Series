"""Account permissions and superadmin immunity; no database or real accounts."""
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock

import httpx
import pytest
from fastapi import FastAPI

from app.auth import get_current_admin, verify_password
from app.routes.admin import admin_router


@pytest.fixture(autouse=True)
def clean_database():
    """Override the integration fixture: all model boundaries are mocked."""


def account(user_id=1, role="superadmin"):
    return SimpleNamespace(
        id=user_id, username=f"account-{user_id}", role=role, is_active=True,
        full_name="Test account", email=None, phone=None, education=None,
        linkedin_url=None, github_url=None, created_at=datetime.now(timezone.utc),
        password_hash="unused", save=AsyncMock(), delete=AsyncMock(),
    )


@pytest.fixture
def api(monkeypatch):
    current = account()
    target = account(2)
    monkeypatch.setattr("app.routes.admin.User.get_or_none", AsyncMock(return_value=target))
    app = FastAPI()
    app.include_router(admin_router)
    app.dependency_overrides[get_current_admin] = lambda: current
    return app, current, target


@pytest.mark.parametrize("body", [
    {"role": "user"}, {"role": "admin"}, {"role": "superadmin"},
    {"is_active": False}, {"is_active": True},
    {"password": "NewPassword123!"},
])
async def test_other_superadmin_is_immune(api, body):
    app, _, target = api
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        response = await client.patch("/admin/users/2", json=body)
    assert response.status_code == 403
    target.save.assert_not_awaited()
    assert target.role == "superadmin" and target.is_active


@pytest.mark.parametrize("is_self", [False, True])
async def test_no_superadmin_can_be_deleted(api, is_self):
    app, current, target = api
    if is_self:
        target.id = current.id
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        response = await client.delete(f"/admin/users/{target.id}")
    assert response.status_code == 403
    target.delete.assert_not_awaited()


@pytest.mark.parametrize("body", [{"role": "admin"}, {"is_active": False}])
async def test_superadmin_cannot_remove_own_access(api, body):
    app, current, target = api
    target.id = current.id
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        response = await client.patch("/admin/users/1", json=body)
    assert response.status_code == 403
    target.save.assert_not_awaited()


async def test_superadmin_can_change_own_password(api):
    app, current, target = api
    target.id = current.id
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        response = await client.patch("/admin/users/1", json={"password": "NewPassword123!"})
    assert response.status_code == 200
    assert verify_password("NewPassword123!", target.password_hash)
    target.save.assert_awaited_once()


@pytest.mark.parametrize("body", [{"role": "admin"}, {"role": "user"}, {"is_active": False}])
async def test_superadmin_can_manage_regular_accounts(api, body):
    app, _, target = api
    target.role = "user"
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        response = await client.patch("/admin/users/2", json=body)
    assert response.status_code == 200
    for key, value in body.items():
        assert response.json()[key] == value
    target.save.assert_awaited_once()


@pytest.mark.parametrize("method,path,body", [
    ("GET", "/admin/users", None),
    ("POST", "/admin/users", {}),
    ("PATCH", "/admin/users/2", {"role": "admin"}),
    ("DELETE", "/admin/users/2", None),
])
async def test_regular_admin_cannot_manage_accounts(api, method, path, body):
    app, current, target = api
    current.role = "admin"
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
        response = await client.request(method, path, json=body)
    assert response.status_code == 403
    target.save.assert_not_awaited()
    target.delete.assert_not_awaited()
