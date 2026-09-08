from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from app.auth import (
    create_access_token,
    create_user_account,
    hash_password,
    verify_password,
    get_current_user,
    ACCESS_TOKEN_EXPIRE_MINUTES,
    MAX_PASSWORD_BYTES,
)
from app.models.models import User
from app.schemas import UserAccountCreate, UserAccountRead

router = APIRouter(prefix="/auth", tags=["Auth"])

# A bcrypt verify against a throwaway hash, so a login for a username that does
# not exist costs the same as one that does and cannot be timed apart.
_DUMMY_HASH = hash_password("timing-equalisation-placeholder")

class LoginRequest(BaseModel):
    username: str = Field(max_length=100)
    password: str = Field(max_length=MAX_PASSWORD_BYTES)
    admin_login: bool = False  # If True, checks that the user has admin/superadmin role

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    username: str

def _issue_token(user: User) -> TokenResponse:
    token = create_access_token(
        data={"sub": user.username, "role": user.role},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return TokenResponse(access_token=token, role=user.role, username=user.username)

@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: UserAccountCreate):
    # Signing up logs you in. Making people retype credentials they just chose
    # was the whole of the old two-step flow.
    user = await create_user_account(payload, role="user")
    return _issue_token(user)

@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest):
    username_clean = payload.username.strip().lower()
    user = await User.get_or_none(username=username_clean, is_active=True)
    if not user:
        user = await User.get_or_none(username__iexact=username_clean, is_active=True)

    if not user:
        # Burn the same bcrypt cost as a real check so "no such user" and "wrong
        # password" are not distinguishable by response time.
        verify_password(payload.password, _DUMMY_HASH)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )
    # If admin login requested, verify the user is actually an admin/superadmin
    if payload.admin_login and user.role not in ["admin", "superadmin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin privileges required for admin login mode",
        )

    return _issue_token(user)

@router.get("/me", response_model=UserAccountRead)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user
