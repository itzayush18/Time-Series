"""Signup: password policy, profile capture, and identity uniqueness."""
import pytest
from httpx import ASGITransport, AsyncClient

from app.main import app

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
