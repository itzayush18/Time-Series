"""
Admin API — protected endpoints for the admin panel.
Admins: CRUD on pages, tasks, site settings.
Superadmins: All of the above + manage other admin accounts.
"""
from datetime import timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr

from app.auth import (
    create_access_token,
    hash_password,
    verify_password,
    get_current_admin,
    get_current_superadmin,
    ACCESS_TOKEN_EXPIRE_MINUTES,
)
from app.models.models import AdminUser, PageContent, SiteSetting, Task

admin_router = APIRouter(prefix="/admin", tags=["Admin"])


# ─── Schemas ──────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    username: str

class AdminUserRead(BaseModel):
    id: int
    username: str
    email: str
    role: str
    is_active: bool

    class Config:
        from_attributes = True

class AdminUserCreate(BaseModel):
    username: str
    email: str
    password: str
    role: str = "admin"

class AdminUserUpdate(BaseModel):
    email: Optional[str] = None
    password: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None

class PageContentWrite(BaseModel):
    title: str
    content: str
    breadcrumb_label: Optional[str] = None
    sort_order: int = 0
    is_published: bool = True

class PageContentRead(BaseModel):
    id: int
    slug: str
    title: str
    content: str
    breadcrumb_label: Optional[str] = None
    sort_order: int
    is_published: bool

    class Config:
        from_attributes = True


class PageContentListItem(BaseModel):
    id: int
    slug: str
    title: str
    breadcrumb_label: Optional[str] = None
    sort_order: int
    is_published: bool

    class Config:
        from_attributes = True


class ResearchPaperWrite(BaseModel):
    title: str
    url: str
    code: Optional[str] = None
    venue: Optional[str] = None
    category: str
    starred: bool = False


class ResearchPaperReadAdmin(BaseModel):
    id: int
    title: str
    url: str
    code: Optional[str] = None
    venue: Optional[str] = None
    category: str
    starred: bool

    class Config:
        from_attributes = True

class SiteSettingWrite(BaseModel):
    value: str

class SiteSettingRead(BaseModel):
    id: int
    key: str
    value: str
    description: Optional[str] = None

    class Config:
        from_attributes = True

class TaskDescriptionUpdate(BaseModel):
    description: str

class TaskRead(BaseModel):
    id: int
    name: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


# ─── Auth Endpoints ───────────────────────────────────────────────────────────

@admin_router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest):
    user = await AdminUser.get_or_none(username=payload.username, is_active=True)
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )
    token = create_access_token(
        data={"sub": user.username, "role": user.role},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return TokenResponse(access_token=token, role=user.role, username=user.username)


@admin_router.get("/me", response_model=AdminUserRead)
async def get_me(current_admin=Depends(get_current_admin)):
    return current_admin


# ─── Page Content Endpoints ───────────────────────────────────────────────────

@admin_router.get("/pages", response_model=List[PageContentListItem])
async def list_pages(_=Depends(get_current_admin)):
    pages = await PageContent.all().order_by("sort_order", "slug")
    return pages


@admin_router.get("/pages/{slug:path}", response_model=PageContentRead)
async def get_page(slug: str, _=Depends(get_current_admin)):
    page = await PageContent.get_or_none(slug=slug)
    if not page:
        raise HTTPException(status_code=404, detail=f"Page '{slug}' not found")
    return page


@admin_router.put("/pages/{slug:path}", response_model=PageContentRead)
async def update_page(slug: str, body: PageContentWrite, _=Depends(get_current_admin)):
    page = await PageContent.get_or_none(slug=slug)
    if not page:
        # Auto-create if it doesn't exist yet (e.g. new dataset pages)
        page = await PageContent.create(slug=slug, **body.model_dump())
    else:
        await page.update_from_dict(body.model_dump()).save()
    return page


@admin_router.post("/pages", response_model=PageContentRead)
async def create_page(slug: str, body: PageContentWrite, _=Depends(get_current_admin)):
    existing = await PageContent.get_or_none(slug=slug)
    if existing:
        raise HTTPException(status_code=409, detail=f"Page with slug '{slug}' already exists")
    page = await PageContent.create(slug=slug, **body.model_dump())
    return page


@admin_router.delete("/pages/{slug:path}", status_code=204)
async def delete_page(slug: str, _=Depends(get_current_superadmin)):
    page = await PageContent.get_or_none(slug=slug)
    if not page:
        raise HTTPException(status_code=404, detail="Page not found")
    await page.delete()


# ─── Site Settings Endpoints ──────────────────────────────────────────────────

@admin_router.get("/settings", response_model=List[SiteSettingRead])
async def list_settings(_=Depends(get_current_admin)):
    return await SiteSetting.all()


@admin_router.put("/settings/{key}", response_model=SiteSettingRead)
async def update_setting(key: str, body: SiteSettingWrite, _=Depends(get_current_admin)):
    setting = await SiteSetting.get_or_none(key=key)
    if not setting:
        raise HTTPException(status_code=404, detail=f"Setting '{key}' not found")
    setting.value = body.value
    await setting.save()
    return setting


# ─── Task Description Endpoints ───────────────────────────────────────────────

@admin_router.get("/tasks", response_model=List[TaskRead])
async def list_tasks(_=Depends(get_current_admin)):
    return await Task.all()


@admin_router.put("/tasks/{task_name}", response_model=TaskRead)
async def update_task(task_name: str, body: TaskDescriptionUpdate, _=Depends(get_current_admin)):
    task = await Task.get_or_none(name=task_name)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_name}' not found")
    task.description = body.description
    await task.save()
    return task


# ─── Admin User Management (Superadmin Only) ──────────────────────────────────

@admin_router.get("/users", response_model=List[AdminUserRead])
async def list_admins(_=Depends(get_current_superadmin)):
    return await AdminUser.all()


@admin_router.post("/users", response_model=AdminUserRead, status_code=201)
async def create_admin(body: AdminUserCreate, current_admin=Depends(get_current_superadmin)):
    existing = await AdminUser.get_or_none(username=body.username)
    if existing:
        raise HTTPException(status_code=409, detail=f"Username '{body.username}' is already taken")
    email_exists = await AdminUser.get_or_none(email=body.email)
    if email_exists:
        raise HTTPException(status_code=409, detail=f"Email '{body.email}' is already registered")
    if body.role not in ("admin", "superadmin"):
        raise HTTPException(status_code=422, detail="role must be 'admin' or 'superadmin'")
    user = await AdminUser.create(
        username=body.username,
        email=body.email,
        password_hash=hash_password(body.password),
        role=body.role,
        created_by=current_admin,
    )
    return user


@admin_router.patch("/users/{user_id}", response_model=AdminUserRead)
async def update_admin(user_id: int, body: AdminUserUpdate, _=Depends(get_current_superadmin)):
    user = await AdminUser.get_or_none(id=user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Admin user not found")
    if body.email is not None:
        user.email = body.email
    if body.password is not None:
        user.password_hash = hash_password(body.password)
    if body.role is not None:
        if body.role not in ("admin", "superadmin"):
            raise HTTPException(status_code=422, detail="role must be 'admin' or 'superadmin'")
        user.role = body.role
    if body.is_active is not None:
        user.is_active = body.is_active
    await user.save()
    return user


@admin_router.delete("/users/{user_id}", status_code=204)
async def delete_admin(user_id: int, current_admin=Depends(get_current_superadmin)):
    user = await AdminUser.get_or_none(id=user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Admin user not found")
    if user.id == current_admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    await user.delete()


# ─── Research Papers Management ────────────────────────────────────────────────

@admin_router.post("/papers", response_model=ResearchPaperReadAdmin, status_code=201)
async def create_paper(body: ResearchPaperWrite, _=Depends(get_current_admin)):
    from app.models.models import ResearchPaper
    paper = await ResearchPaper.create(
        title=body.title.strip(),
        url=body.url.strip(),
        code=body.code.strip() if body.code else None,
        venue=body.venue.strip() if body.venue else None,
        category=body.category.strip(),
        starred=body.starred,
    )
    return paper


@admin_router.put("/papers/{paper_id}", response_model=ResearchPaperReadAdmin)
async def update_paper(paper_id: int, body: ResearchPaperWrite, _=Depends(get_current_admin)):
    from app.models.models import ResearchPaper
    paper = await ResearchPaper.get_or_none(id=paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Research paper not found")
    paper.title = body.title.strip()
    paper.url = body.url.strip()
    paper.code = body.code.strip() if body.code else None
    paper.venue = body.venue.strip() if body.venue else None
    paper.category = body.category.strip()
    paper.starred = body.starred
    await paper.save()
    return paper


@admin_router.delete("/papers/{paper_id}", status_code=204)
async def delete_paper(paper_id: int, _=Depends(get_current_admin)):
    from app.models.models import ResearchPaper
    paper = await ResearchPaper.get_or_none(id=paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Research paper not found")
    await paper.delete()
