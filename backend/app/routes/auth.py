from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from typing import Optional
from app.auth import (
    create_access_token,
    hash_password,
    verify_password,
    get_current_user,
    ACCESS_TOKEN_EXPIRE_MINUTES,
)
from app.models.models import AdminUser

router = APIRouter(prefix="/auth", tags=["Auth"])

class RegisterRequest(BaseModel):
    username: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str
    admin_login: bool = False  # If True, checks that the user has admin/superadmin role

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    username: str

class UserProfileRead(BaseModel):
    id: int
    username: str
    role: str
    is_active: bool
    created_at: str

    class Config:
        from_attributes = True

@router.post("/register", response_model=UserProfileRead, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest):
    username_clean = payload.username.strip().lower()
    if len(username_clean) < 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username must be at least 3 characters long",
        )
    if len(payload.password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters long",
        )
    
    existing = await AdminUser.get_or_none(username=username_clean)
    if not existing:
        existing = await AdminUser.get_or_none(username__iexact=username_clean)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username is already taken",
        )
    
    user = await AdminUser.create(
        username=username_clean,
        password_hash=hash_password(payload.password),
        role="user",
        is_active=True
    )
    
    return UserProfileRead(
        id=user.id,
        username=user.username,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at.isoformat()
    )

@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest):
    username_clean = payload.username.strip().lower()
    user = await AdminUser.get_or_none(username=username_clean, is_active=True)
    if not user:
        user = await AdminUser.get_or_none(username__iexact=username_clean, is_active=True)
        
    if not user or not verify_password(payload.password, user.password_hash):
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
        
    token = create_access_token(
        data={"sub": user.username, "role": user.role},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return TokenResponse(access_token=token, role=user.role, username=user.username)

@router.get("/me", response_model=UserProfileRead)
async def get_me(current_user: AdminUser = Depends(get_current_user)):
    return UserProfileRead(
        id=current_user.id,
        username=current_user.username,
        role=current_user.role,
        is_active=current_user.is_active,
        created_at=current_user.created_at.isoformat()
    )
