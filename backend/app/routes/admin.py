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
    role: str
    is_active: bool

    class Config:
        from_attributes = True

class AdminUserCreate(BaseModel):
    username: str
    password: str
    role: str = "admin"

class AdminUserUpdate(BaseModel):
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
    content: Optional[str] = None

class TaskRead(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    content: Optional[str] = None

    class Config:
        from_attributes = True


class DatasetWrite(BaseModel):
    name: str
    domain: str
    description: Optional[str] = None
    time_series_count: int = 1
    frequency: str = "Hourly"
    variables_count: int = 1
    content: Optional[str] = None


class DatasetReadAdmin(BaseModel):
    id: int
    name: str
    domain: str
    description: Optional[str] = None
    time_series_count: int
    frequency: str
    variables_count: int
    content: Optional[str] = None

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
    if body.content is not None:
        task.content = body.content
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
    if body.role not in ("admin", "superadmin"):
        raise HTTPException(status_code=422, detail="role must be 'admin' or 'superadmin'")
    user = await AdminUser.create(
        username=body.username,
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


# ─── Dataset Management ────────────────────────────────────────────────────────

@admin_router.get("/datasets", response_model=List[DatasetReadAdmin])
async def list_datasets_admin(_=Depends(get_current_admin)):
    from app.models.models import Dataset
    return await Dataset.all().order_by("name")


@admin_router.post("/datasets", response_model=DatasetReadAdmin, status_code=201)
async def create_dataset(body: DatasetWrite, _=Depends(get_current_admin)):
    from app.models.models import Dataset
    existing = await Dataset.get_or_none(name=body.name.strip())
    if existing:
        raise HTTPException(status_code=409, detail=f"Dataset '{body.name}' already exists")
    dataset = await Dataset.create(
        name=body.name.strip(),
        domain=body.domain.strip(),
        description=body.description,
        time_series_count=body.time_series_count,
        frequency=body.frequency,
        variables_count=body.variables_count,
        content=body.content,
    )
    return dataset


@admin_router.put("/datasets/{dataset_id}", response_model=DatasetReadAdmin)
async def update_dataset(dataset_id: int, body: DatasetWrite, _=Depends(get_current_admin)):
    from app.models.models import Dataset
    dataset = await Dataset.get_or_none(id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    # Check name uniqueness if changing name
    if body.name.strip() != dataset.name:
        conflict = await Dataset.get_or_none(name=body.name.strip())
        if conflict:
            raise HTTPException(status_code=409, detail=f"Dataset '{body.name}' already exists")
    dataset.name = body.name.strip()
    dataset.domain = body.domain.strip()
    dataset.description = body.description
    dataset.time_series_count = body.time_series_count
    dataset.frequency = body.frequency
    dataset.variables_count = body.variables_count
    if body.content is not None:
        dataset.content = body.content
    await dataset.save()
    return dataset


@admin_router.delete("/datasets/{dataset_id}", status_code=204)
async def delete_dataset(dataset_id: int, _=Depends(get_current_superadmin)):
    from app.models.models import Dataset
    dataset = await Dataset.get_or_none(id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    await dataset.delete()
