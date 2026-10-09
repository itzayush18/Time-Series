"""Account signup and environment-managed superadmin provisioning."""
import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app
from app import auth
from app.models.models import User

GOOD = {
    "username": "newcomer",
    "password": "Str0ng-Passw0rd!",
    "full_name": "Ada Lovelace",
    "email": "Ada@Example.COM",
    "education": "PhD, Mathematics",
    "phone": "+91 90000 00000",
    "linkedin_url": "https://linkedin.com/in/ada",
    "github_url": "",
}


async def _post(body):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post("/auth/register", json=body)


@pytest.mark.parametrize("password", [
    "short1!A",           # under 12 characters
    "alllowercase12!",    # no uppercase
    "ALLUPPERCASE12!",    # no lowercase
    "NoDigitsHere!!!",    # no digit
    "NoSymbolsHere12",    # no symbol
])
async def test_weak_passwords_rejected(password):
    res = await _post({**GOOD, "password": password})
    assert res.status_code == 422, res.text
    assert "Password must contain" in res.text


async def test_signup_returns_token_and_stores_profile():
    res = await _post(GOOD)
    assert res.status_code == 201, res.text
    body = res.json()
    assert body["role"] == "user" and body["access_token"]

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        me = await client.get("/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    profile = me.json()
    assert profile["full_name"] == "Ada Lovelace"
    assert profile["email"] == "ada@example.com"  # normalised for the unique index
    assert profile["education"] == "PhD, Mathematics"
    assert profile["linkedin_url"] == "https://linkedin.com/in/ada"
    assert profile["github_url"] is None  # blank optional field, not ""


async def test_duplicate_username_or_email_is_a_conflict():
    assert (await _post(GOOD)).status_code == 201
    same_email = await _post({**GOOD, "username": "someone-else"})
    assert same_email.status_code == 409, same_email.text
    same_username = await _post({**GOOD, "username": "NEWCOMER", "email": "other@example.com"})
    assert same_username.status_code == 409, same_username.text


async def test_profile_fields_are_required():
    for field in ("full_name", "email", "education"):
        res = await _post({**GOOD, field: ""})
        assert res.status_code == 422, f"{field} accepted a blank value"


async def test_unsafe_profile_url_rejected():
    res = await _post({**GOOD, "github_url": "javascript:alert(1)"})
    assert res.status_code == 422, res.text


@pytest.fixture
def superadmin_env(monkeypatch):
    monkeypatch.setenv("SUPERADMIN_USERNAME", "superadmin")
    monkeypatch.setenv("SUPERADMIN_PASSWORD", GOOD["password"])
    monkeypatch.delenv("SUPERADMIN_EMAIL", raising=False)


@pytest.mark.parametrize("password", [None, ""])
async def test_superadmin_without_password_leaves_accounts_untouched(monkeypatch, superadmin_env, password):
    if password is None:
        monkeypatch.delenv("SUPERADMIN_PASSWORD", raising=False)
    else:
        monkeypatch.setenv("SUPERADMIN_PASSWORD", password)
    await auth.sync_superadmin_from_env()
    assert await User.all().count() == 0


async def test_superadmin_env_creates_account_and_can_log_in(monkeypatch, superadmin_env):
    monkeypatch.setenv("SUPERADMIN_USERNAME", "  Maintainer  ")
    monkeypatch.setenv("SUPERADMIN_EMAIL", "Admin@Example.ORG")
    await auth.sync_superadmin_from_env()
    user = await User.get(username="maintainer")
    assert user.role == "superadmin"
    assert user.email == "admin@example.org"
    assert user.password_hash != GOOD["password"]
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post("/auth/login", json={
            "username": "MAINTAINER", "password": GOOD["password"], "admin_login": True,
        })
    assert response.status_code == 200, response.text
    assert response.json()["role"] == "superadmin"


async def test_superadmin_matching_password_does_not_rewrite_hash(monkeypatch, superadmin_env):
    await auth.sync_superadmin_from_env()
    original = await User.get(username="superadmin")
    def unexpected_hash(password):
        pytest.fail("An unchanged password must not be rehashed")
    monkeypatch.setattr(auth, "hash_password", unexpected_hash)
    await auth.sync_superadmin_from_env()
    current = await User.get(username="superadmin")
    assert current.password_hash == original.password_hash
    assert current.updated_at == original.updated_at
    assert await User.all().count() == 1


async def test_superadmin_password_sync_preserves_profile_role_and_active_status(monkeypatch, superadmin_env):
    await auth.sync_superadmin_from_env()
    user = await User.get(username="superadmin")
    user.full_name = "Existing Owner"
    user.email = "owner@example.org"
    user.is_active = False
    await user.save()
    monkeypatch.setenv("SUPERADMIN_PASSWORD", "An0ther-Str0ng-Pass!")
    monkeypatch.setenv("SUPERADMIN_EMAIL", "replacement@example.org")
    await auth.sync_superadmin_from_env()
    await user.refresh_from_db()
    assert auth.verify_password("An0ther-Str0ng-Pass!", user.password_hash)
    assert user.role == "superadmin" and user.is_active is False
    assert user.full_name == "Existing Owner" and user.email == "owner@example.org"


@pytest.mark.parametrize("role", ["user", "admin"])
async def test_superadmin_sync_refuses_other_roles(superadmin_env, role):
    user = await User.create(username="superadmin", role=role, password_hash="unchanged")
    with pytest.raises(ValueError, match="not a superadmin"):
        await auth.sync_superadmin_from_env()
    await user.refresh_from_db()
    assert user.role == role and user.password_hash == "unchanged"


@pytest.mark.parametrize("name,value", [
    ("SUPERADMIN_USERNAME", ""), ("SUPERADMIN_USERNAME", "   "),
    ("SUPERADMIN_USERNAME", "xy"), ("SUPERADMIN_USERNAME", "x" * 101),
    ("SUPERADMIN_PASSWORD", "   "), ("SUPERADMIN_PASSWORD", "weak"),
    ("SUPERADMIN_PASSWORD", "Aa1!" + "é" * 35),
    ("SUPERADMIN_EMAIL", "invalid-email"),
])
async def test_invalid_superadmin_env_never_creates_an_account(monkeypatch, superadmin_env, name, value):
    monkeypatch.setenv(name, value)
    with pytest.raises(ValueError, match=name) as error:
        await auth.sync_superadmin_from_env()
    if name == "SUPERADMIN_PASSWORD" and value.strip():
        assert value not in str(error.value)
    assert await User.all().count() == 0
