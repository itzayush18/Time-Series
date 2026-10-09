"""Account provisioning, password hashing and JWT authentication."""
import os
from pathlib import Path
from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, status, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt

# ─── Config ──────────────────────────────────────────────────────────────────

# Import order must not decide whether the secret is found, so load local env
# files here too — this is a no-op when database.py already loaded them.
load_dotenv(Path(__file__).resolve().parents[2] / "backend.env", override=False)

# No default. A fallback literal means a deployment that forgets the variable
# boots anyway and anyone can mint a token for the seeded superadmin.
SECRET_KEY = os.getenv("ADMIN_SECRET_KEY")
if not SECRET_KEY:
    raise RuntimeError(
        "ADMIN_SECRET_KEY is not set. Generate one with "
        "`python -c \"import secrets; print(secrets.token_urlsafe(48))\"` "
        "and put it in backend.env (local) or the container environment (deploy)."
    )
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 8  # 8 hours

# bcrypt hashes at most 72 bytes and raises on anything longer.
MAX_PASSWORD_BYTES = 72

bearer_scheme = HTTPBearer(auto_error=False)

# ─── Password Helpers ─────────────────────────────────────────────────────────

def hash_password(plain: str) -> str:
    if len(plain.encode()) > MAX_PASSWORD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Password must be at most {MAX_PASSWORD_BYTES} bytes.",
        )
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()

def verify_password(plain: str, hashed: str) -> bool:
    # An over-long password is a failed login, not a 500.
    try:
        return bcrypt.checkpw(plain.encode(), hashed.encode())
    except ValueError:
        return False


async def sync_superadmin_from_env() -> None:
    """Apply optional environment credentials after the SQL schema is restored.

    An unset/empty password disables provisioning. Existing accounts must
    already be superadmins; their profile and active status are preserved.
    """
    password = os.getenv("SUPERADMIN_PASSWORD")
    if not password:
        return

    from pydantic import TypeAdapter, ValidationError
    from app.models.models import User
    from app.schemas.schemas import NormalisedEmail, StrongPassword

    username = os.getenv("SUPERADMIN_USERNAME", "superadmin").strip().lower()
    if not 3 <= len(username) <= 100:
        raise ValueError("SUPERADMIN_USERNAME must contain 3 to 100 characters.")
    if len(password.encode()) > MAX_PASSWORD_BYTES:
        raise ValueError(f"SUPERADMIN_PASSWORD must be at most {MAX_PASSWORD_BYTES} bytes.")
    try:
        TypeAdapter(StrongPassword).validate_python(password)
    except ValidationError:
        raise ValueError("SUPERADMIN_PASSWORD does not meet the signup password policy.") from None

    user = await User.get_or_none(username__iexact=username)
    if user is None:
        email = (os.getenv("SUPERADMIN_EMAIL") or "").strip() or None
        if email:
            try:
                email = TypeAdapter(NormalisedEmail).validate_python(email)
            except ValidationError:
                raise ValueError("SUPERADMIN_EMAIL must be a valid email address.") from None
        # get_or_create also handles two API processes bootstrapping together.
        user, created = await User.get_or_create(
            username=username,
            defaults={
                "password_hash": hash_password(password),
                "role": "superadmin",
                "full_name": "Platform Superadmin",
                "email": email,
                "education": "N/A",
            },
        )
        if created:
            return
    if user.role != "superadmin":
        raise ValueError("The configured account is not a superadmin; refusing to change its role or password.")
    if not verify_password(password, user.password_hash):
        user.password_hash = hash_password(password)
        await user.save(update_fields=["password_hash"])


# ─── Account Creation ─────────────────────────────────────────────────────────

async def create_user_account(payload, *, role: str, created_by=None):
    """Create an account from a UserAccountCreate-shaped payload.

    Shared by POST /auth/register and POST /admin/users so both normalise the
    username, enforce the same uniqueness rules and store the same profile.
    """
    from tortoise.exceptions import IntegrityError
    from app.models.models import User

    username = payload.username.strip().lower()
    if len(username) < 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username must be at least 3 characters long",
        )
    if await User.filter(username__iexact=username).exists():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username is already taken")
    if await User.filter(email__iexact=payload.email).exists():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That email address is already registered",
        )

    try:
        return await User.create(
            username=username,
            password_hash=hash_password(payload.password),
            role=role,
            is_active=True,
            created_by=created_by,
            full_name=payload.full_name,
            email=payload.email,
            phone=payload.phone,
            education=payload.education,
            linkedin_url=payload.linkedin_url,
            github_url=payload.github_url,
        )
    except IntegrityError:
        # The checks above race two concurrent signups, so the unique indexes are
        # what actually decide; report the same conflict rather than a 500.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="That username or email address is already taken",
        )

# ─── JWT Token ────────────────────────────────────────────────────────────────

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )

# ─── FastAPI Dependencies ─────────────────────────────────────────────────────

async def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme)):
    """Dependency that validates JWT and returns any active user (user, admin, superadmin)."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_token(credentials.credentials)
    username: Optional[str] = payload.get("sub")
    if not username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")

    from app.models.models import User
    user = await User.get_or_none(username=username, is_active=True)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")
    return user


async def get_current_admin(credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme)):
    """Dependency that validates JWT and returns admin or superadmin user data."""
    user = await get_current_user(credentials)
    if user.role not in ["admin", "superadmin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required for this action",
        )
    return user


async def get_current_superadmin(current_admin=Depends(get_current_admin)):
    """Dependency that also checks the user has the 'superadmin' role."""
    if current_admin.role != "superadmin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Superadmin privileges required for this action",
        )
    return current_admin


async def get_user_from_token_or_param(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    token: Optional[str] = Query(None)
):
    """Dependency that accepts JWT token from either Authorization header or ?token= query parameter."""
    raw_token = None
    if credentials:
        raw_token = credentials.credentials
    elif token:
        raw_token = token

    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_token(raw_token)
    username: Optional[str] = payload.get("sub")
    if not username:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")

    from app.models.models import User
    user = await User.get_or_none(username=username, is_active=True)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")
    return user


