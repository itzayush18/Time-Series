"""
Admin API — protected endpoints for the admin panel.
Admins: CRUD on pages, tasks, site settings.
Superadmins: All of the above + manage other admin accounts.
"""
from datetime import datetime, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.auth import (
    create_access_token,
    create_user_account,
    hash_password,
    verify_password,
    get_current_admin,
    get_current_superadmin,
    ACCESS_TOKEN_EXPIRE_MINUTES,
    MAX_PASSWORD_BYTES,
)
from app.models.models import User, PageContent, SiteSetting, Task
from app.sanitize import is_safe_url, sanitize_guide_html, strip_tags
from app.schemas import (
    MetricConfigRead,
    MetricCreate,
    MetricRead,
    ResultCreate,
    StrongPassword,
    TaskMetricWrite,
    UserAccountCreate,
    UserAccountRead,
)
from app.services.task_metrics import metrics_for_task, set_task_metrics

admin_router = APIRouter(prefix="/admin", tags=["Admin"])

ROLES = ("user", "admin", "superadmin")


# ─── Schemas ──────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    username: str

class UserCreate(UserAccountCreate):
    # Least privilege: an omitted role creates a plain user, not an admin.
    role: str = "user"

class UserUpdate(BaseModel):
    password: Optional[StrongPassword] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None

class PageContentWrite(BaseModel):
    title: str = Field(max_length=512)
    content: str
    breadcrumb_label: Optional[str] = Field(None, max_length=255)
    sort_order: int = 0
    is_published: bool = True

    # CMS pages are admin-authored but rendered raw on the public site, so an
    # admin account is still a path to stored XSS against a superadmin.
    @field_validator("content")
    @classmethod
    def clean_content(cls, v: str) -> str:
        return sanitize_guide_html(v)

    @field_validator("title", "breadcrumb_label")
    @classmethod
    def clean_text(cls, v: Optional[str]) -> Optional[str]:
        return strip_tags(v)

class PageContentRead(BaseModel):
    id: int
    slug: str
    title: str
    content: str
    breadcrumb_label: Optional[str] = None
    sort_order: int
    is_published: bool

    model_config = ConfigDict(from_attributes=True)


class PageContentListItem(BaseModel):
    id: int
    slug: str
    title: str
    breadcrumb_label: Optional[str] = None
    sort_order: int
    is_published: bool

    model_config = ConfigDict(from_attributes=True)


class ResearchPaperWrite(BaseModel):
    title: str = Field(max_length=512)
    url: str = Field(max_length=512)
    code: Optional[str] = Field(None, max_length=512)
    venue: Optional[str] = Field(None, max_length=255)
    category: str = Field(max_length=255)
    starred: bool = False

    @field_validator("title", "venue", "category")
    @classmethod
    def clean_text(cls, v: Optional[str]) -> Optional[str]:
        return strip_tags(v)

    # These land in a public <a href>, so anything but http(s) is rejected.
    @field_validator("url", "code")
    @classmethod
    def check_url(cls, v: Optional[str]) -> Optional[str]:
        if not is_safe_url(v):
            raise ValueError("URL must start with http:// or https://")
        return v.strip() if v else v


class ResearchPaperReadAdmin(BaseModel):
    id: int
    title: str
    url: str
    code: Optional[str] = None
    venue: Optional[str] = None
    category: str
    starred: bool

    model_config = ConfigDict(from_attributes=True)

class SiteSettingWrite(BaseModel):
    value: str

    # Settings are titles and blurbs printed into the page, not rich text.
    @field_validator("value")
    @classmethod
    def clean_value(cls, v: str) -> str:
        return strip_tags(v)

class SiteSettingRead(BaseModel):
    id: int
    key: str
    value: str
    description: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class TaskDescriptionUpdate(BaseModel):
    description: str
    content: Optional[str] = None

    @field_validator("content")
    @classmethod
    def clean_content(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_guide_html(v)

    @field_validator("description")
    @classmethod
    def clean_description(cls, v: str) -> str:
        return strip_tags(v)

class TaskRead(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    content: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class TaskWrite(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: Optional[str] = None
    content: Optional[str] = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        name = strip_tags(v).strip()
        if not name:
            raise ValueError("Task name cannot be empty")
        return name

    @field_validator("content")
    @classmethod
    def clean_content(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_guide_html(v)

    @field_validator("description")
    @classmethod
    def clean_description(cls, v: Optional[str]) -> Optional[str]:
        return strip_tags(v)


class DatasetWrite(BaseModel):
    name: str = Field(max_length=255)
    domain: str = Field(max_length=255)
    description: Optional[str] = None
    time_series_count: int = Field(1, ge=0, le=2_000_000_000)
    frequency: str = Field("Hourly", max_length=50)
    variables_count: int = Field(1, ge=0, le=2_000_000_000)
    content: Optional[str] = None

    # Research metadata: the submission form collects all of this, so leaving it
    # out of the admin schema meant an admin edit silently dropped nothing but
    # could never fix any of it either.
    license: Optional[str] = Field(None, max_length=100)
    citation: Optional[str] = None
    doi: Optional[str] = Field(None, max_length=255)
    homepage: Optional[str] = Field(None, max_length=512)
    paper_url: Optional[str] = Field(None, max_length=512)
    authors: Optional[list[str]] = None
    publication_year: Optional[int] = Field(None, ge=1800, le=2200)
    tags: Optional[list[str]] = None
    supported_tasks: Optional[list[str]] = None

    @field_validator("content")
    @classmethod
    def clean_content(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_guide_html(v)

    @field_validator("homepage", "paper_url")
    @classmethod
    def check_url(cls, v: Optional[str]) -> Optional[str]:
        if not is_safe_url(v):
            raise ValueError("URL must start with http:// or https://")
        return v


class DatasetReadAdmin(BaseModel):
    id: int
    name: str
    domain: str
    description: Optional[str] = None
    time_series_count: int
    frequency: str
    variables_count: int
    content: Optional[str] = None
    license: Optional[str] = None
    citation: Optional[str] = None
    doi: Optional[str] = None
    homepage: Optional[str] = None
    paper_url: Optional[str] = None
    authors: Optional[list[str]] = None
    publication_year: Optional[int] = None
    tags: Optional[list[str]] = None
    supported_tasks: Optional[list[str]] = None
    approval_status: str = "approved"
    is_published: bool = True

    model_config = ConfigDict(from_attributes=True)


class ModelWrite(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None
    paper_title: Optional[str] = Field(None, max_length=512)
    paper_url: Optional[str] = Field(None, max_length=512)
    github_url: Optional[str] = Field(None, max_length=512)
    publication_year: Optional[int] = Field(None, ge=1800, le=2200)

    # Name and description are printed as text on /models, so tags in them are
    # either a mistake or an attempt at markup injection.
    @field_validator("paper_title", "description")
    @classmethod
    def clean_text(cls, v: Optional[str]) -> Optional[str]:
        return strip_tags(v)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        name = (strip_tags(v) or "").strip()
        if not name:
            raise ValueError("Model name cannot be empty")
        return name

    # Both land in a public <a href>.
    @field_validator("paper_url", "github_url")
    @classmethod
    def check_url(cls, v: Optional[str]) -> Optional[str]:
        if not is_safe_url(v):
            raise ValueError("URL must start with http:// or https://")
        return v


class ModelReadAdmin(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    paper_title: Optional[str] = None
    paper_url: Optional[str] = None
    github_url: Optional[str] = None
    publication_year: Optional[int] = None
    created_at: datetime
    # A model has no tasks column — the tasks it covers are the tasks of its
    # results, so both of these are derived.
    result_count: int = 0
    tasks: List[str] = []

    model_config = ConfigDict(from_attributes=True)


class ModelResultRead(BaseModel):
    """A result row flattened to names, for the per-model results table. Narrower
    than ResultRead on purpose — that one nests the whole dataset."""
    id: int
    model_name: str
    task_name: str
    dataset_name: str
    metric_name: str
    value: float
    prediction_horizon: Optional[int] = None
    lookback_window: Optional[int] = None


# ─── Auth Endpoints ───────────────────────────────────────────────────────────

@admin_router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest):
    user = await User.get_or_none(username=payload.username, is_active=True)
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
        )
    # This is the admin panel's login endpoint, so it asserts the role the same
    # way /auth/login does with admin_login=true. Without it a plain user got a
    # token and a successful-looking login here.
    if user.role not in ("admin", "superadmin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account does not have admin access",
        )
    token = create_access_token(
        data={"sub": user.username, "role": user.role},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return TokenResponse(access_token=token, role=user.role, username=user.username)


@admin_router.get("/me", response_model=UserAccountRead)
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


# ─── Tasks, Metrics and their mapping ─────────────────────────────────────────
# These exist so a new task or metric is usable end to end without a code change.

@admin_router.post("/tasks", response_model=TaskRead, status_code=201)
async def create_task(body: TaskWrite, _=Depends(get_current_admin)):
    if await Task.get_or_none(name=body.name):
        raise HTTPException(status_code=409, detail=f"Task '{body.name}' already exists")
    return await Task.create(name=body.name, description=body.description, content=body.content)


@admin_router.get("/metrics", response_model=List[MetricRead])
async def list_metrics(_=Depends(get_current_admin)):
    from app.models.models import Metric
    return await Metric.all().order_by("name")


@admin_router.post("/metrics", response_model=MetricRead, status_code=201)
async def create_metric(body: MetricCreate, _=Depends(get_current_admin)):
    from app.models.models import Metric
    if await Metric.get_or_none(name=body.name):
        raise HTTPException(status_code=409, detail=f"Metric '{body.name}' already exists")
    return await Metric.create(name=body.name, higher_is_better=body.higher_is_better)


@admin_router.get("/tasks/{task_name}/metrics", response_model=List[MetricConfigRead])
async def get_task_metrics(task_name: str, _=Depends(get_current_admin)):
    task = await Task.get_or_none(name=task_name)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_name}' not found")
    rows = await metrics_for_task(task.id)
    return [
        MetricConfigRead(
            name=r.metric.name,
            higher_is_better=r.metric.higher_is_better,
            is_primary=r.is_primary,
        )
        for r in rows
    ]


@admin_router.put("/tasks/{task_name}/metrics", response_model=List[MetricConfigRead])
async def put_task_metrics(
    task_name: str,
    body: List[TaskMetricWrite],
    _=Depends(get_current_admin),
):
    """Replace which metrics this task accepts. Exactly one entry may be primary;
    an empty list means 'accept any metric'."""
    task = await Task.get_or_none(name=task_name)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{task_name}' not found")
    if sum(1 for e in body if e.is_primary) > 1:
        raise HTTPException(status_code=422, detail="Only one metric can be primary")
    try:
        await set_task_metrics(task, [(e.metric_name, e.is_primary) for e in body])
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    return await get_task_metrics(task_name, _)


# ─── User Management (Superadmin Only) ────────────────────────────────────────

@admin_router.get("/users", response_model=List[UserAccountRead])
async def list_admins(_=Depends(get_current_superadmin)):
    return await User.all().order_by("-created_at")


@admin_router.post("/users", response_model=UserAccountRead, status_code=201)
async def create_admin(body: UserCreate, current_admin=Depends(get_current_superadmin)):
    if body.role not in ROLES:
        raise HTTPException(status_code=422, detail=f"role must be one of: {', '.join(ROLES)}")
    return await create_user_account(body, role=body.role, created_by=current_admin)


@admin_router.patch("/users/{user_id}", response_model=UserAccountRead)
async def update_admin(user_id: int, body: UserUpdate, current_admin=Depends(get_current_superadmin)):
    user = await User.get_or_none(id=user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Admin user not found")
    if user.role == "superadmin" and (
        body.role is not None
        or body.is_active is not None
        or (body.password is not None and user.id != current_admin.id)
    ):
        raise HTTPException(
            status_code=403,
            detail="Superadmin accounts are protected. Their role and active status cannot be changed, and only the account owner can change its password.",
        )
    # Same reasoning as delete: a superadmin demoting or deactivating themselves
    # can lock the last admin out of the panel with no way back in.
    if user.id == current_admin.id and (body.role is not None or body.is_active is not None):
        raise HTTPException(status_code=400, detail="Cannot change your own role or active state")
    if body.password is not None:
        user.password_hash = hash_password(body.password)
    if body.role is not None:
        if body.role not in ROLES:
            raise HTTPException(status_code=422, detail=f"role must be one of: {', '.join(ROLES)}")
        user.role = body.role
    if body.is_active is not None:
        user.is_active = body.is_active
    await user.save()
    return user


@admin_router.delete("/users/{user_id}", status_code=204)
async def delete_admin(user_id: int, current_admin=Depends(get_current_superadmin)):
    user = await User.get_or_none(id=user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Admin user not found")
    if user.role == "superadmin":
        raise HTTPException(status_code=403, detail="Superadmin accounts are protected and cannot be deleted")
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
    fields = body.model_dump()
    fields["name"] = fields["name"].strip()
    fields["domain"] = fields["domain"].strip()
    return await Dataset.create(**fields)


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
    fields = body.model_dump()
    fields["name"] = fields["name"].strip()
    fields["domain"] = fields["domain"].strip()
    # content is the only field an empty PUT should not blank out — the editor
    # sends it separately from the metadata form.
    if fields.get("content") is None:
        fields.pop("content")
    await dataset.update_from_dict(fields).save()
    return dataset


@admin_router.delete("/datasets/{dataset_id}", status_code=204)
async def delete_dataset(dataset_id: int, _=Depends(get_current_superadmin)):
    from app.models.models import Dataset
    dataset = await Dataset.get_or_none(id=dataset_id)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")
    await dataset.delete()


# ─── Model Management ──────────────────────────────────────────────────────────
# Registered models, as opposed to /admin/models/submissions which is the review
# queue. Approving a submission creates a row here; everything after that (fixing
# a paper link, retitling, moving a result to another task) happens through these.
# Registered after model_submissions_router in main.py, so /admin/models/submissions
# still wins over these paths.

async def _model_admin(m) -> ModelReadAdmin:
    """One model with its result stats. The list endpoint aggregates in a single
    pass instead of calling this per row."""
    from app.models.models import Result
    rows = await Result.filter(model_id=m.id).values("task__name")
    return ModelReadAdmin.model_validate(m).model_copy(update={
        "result_count": len(rows),
        "tasks": sorted({r["task__name"] for r in rows}),
    })


async def _result_rows(**filters) -> List[ModelResultRead]:
    from app.models.models import Result
    rows = await Result.filter(**filters).values(
        "id", "value", "prediction_horizon", "lookback_window",
        "model__name", "task__name", "dataset__name", "metric__name",
    )
    return [
        ModelResultRead(
            id=r["id"],
            model_name=r["model__name"],
            task_name=r["task__name"],
            dataset_name=r["dataset__name"],
            metric_name=r["metric__name"],
            value=r["value"],
            prediction_horizon=r["prediction_horizon"],
            lookback_window=r["lookback_window"],
        )
        for r in rows
    ]


@admin_router.get("/models", response_model=List[ModelReadAdmin])
async def list_models_admin(_=Depends(get_current_admin)):
    from app.models.models import Model, Result
    models = await Model.all().order_by("name")
    # One join over results rather than two queries per model.
    rows = await Result.all().values("model_id", "task__name")
    counts: dict[int, int] = {}
    task_names: dict[int, set] = {}
    for r in rows:
        counts[r["model_id"]] = counts.get(r["model_id"], 0) + 1
        task_names.setdefault(r["model_id"], set()).add(r["task__name"])
    return [
        ModelReadAdmin.model_validate(m).model_copy(update={
            "result_count": counts.get(m.id, 0),
            "tasks": sorted(task_names.get(m.id, set())),
        })
        for m in models
    ]


@admin_router.post("/models", response_model=ModelReadAdmin, status_code=201)
async def create_model_admin(body: ModelWrite, _=Depends(get_current_admin)):
    from app.models.models import Model
    # iexact, matching submission approval, so TimesNet and TimesNET stay one model.
    if await Model.filter(name__iexact=body.name).first():
        raise HTTPException(status_code=409, detail=f"Model '{body.name}' already exists")
    model = await Model.create(**body.model_dump())
    return await _model_admin(model)


@admin_router.put("/models/{model_id}", response_model=ModelReadAdmin)
async def update_model_admin(model_id: int, body: ModelWrite, _=Depends(get_current_admin)):
    from app.models.models import Model
    model = await Model.get_or_none(id=model_id)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    if body.name.lower() != model.name.lower():
        if await Model.filter(name__iexact=body.name).exclude(id=model_id).first():
            raise HTTPException(status_code=409, detail=f"Model '{body.name}' already exists")
    await model.update_from_dict(body.model_dump()).save()
    return await _model_admin(model)


@admin_router.delete("/models/{model_id}", status_code=204)
async def delete_model_admin(model_id: int, _=Depends(get_current_superadmin)):
    """Superadmin only, and it takes the model's results with it — Result.model
    cascades — which is why the list endpoint reports result_count."""
    from app.models.models import Model
    model = await Model.get_or_none(id=model_id)
    if not model:
        raise HTTPException(status_code=404, detail="Model not found")
    await model.delete()


# ─── Benchmark Results ─────────────────────────────────────────────────────────
# A model covers a task because it has a result for it, so editing results is how
# a model's tasks change. Creation stays on POST /results (already admin-only and
# already validates the metric against task_metrics).

@admin_router.get("/models/{model_id}/results", response_model=List[ModelResultRead])
async def list_model_results(model_id: int, _=Depends(get_current_admin)):
    from app.models.models import Model
    if not await Model.exists(id=model_id):
        raise HTTPException(status_code=404, detail="Model not found")
    return await _result_rows(model_id=model_id)


@admin_router.put("/results/{result_id}", response_model=ModelResultRead)
async def update_result_admin(result_id: int, body: ResultCreate, _=Depends(get_current_admin)):
    from app.models.models import Dataset, Metric, Model, Result
    from app.services.task_metrics import allowed_metric_names

    result = await Result.get_or_none(id=result_id)
    if not result:
        raise HTTPException(status_code=404, detail="Result not found")

    model = await Model.filter(name__iexact=body.model_name).first()
    # Approved+published only, the same set POST /results can pick from — an edit
    # must not point a public leaderboard row at a dataset still in review.
    dataset = await Dataset.filter(
        name=body.dataset_name, is_published=True, approval_status="approved"
    ).first()
    task = await Task.get_or_none(name=body.task_name)
    metric = await Metric.get_or_none(name=body.metric_name)
    for label, obj, name in (
        ("Model", model, body.model_name),
        ("Dataset", dataset, body.dataset_name),
        ("Task", task, body.task_name),
        ("Metric", metric, body.metric_name),
    ):
        if not obj:
            raise HTTPException(status_code=404, detail=f"{label} '{name}' does not exist")

    # Same rule POST /results enforces: an edit must not park a metric on a task
    # that rejects it, or the leaderboard silently ignores the row.
    allowed = await allowed_metric_names(task.id)
    if allowed is not None and metric.name not in allowed:
        raise HTTPException(
            status_code=422,
            detail=f"Metric '{metric.name}' is not allowed for task '{task.name}'. "
                   f"Allowed: {', '.join(sorted(allowed))}.",
        )

    result.model_id = model.id
    result.dataset_id = dataset.id
    result.task_id = task.id
    result.metric_id = metric.id
    result.value = body.value
    result.prediction_horizon = body.prediction_horizon
    result.lookback_window = body.lookback_window
    await result.save()
    rows = await _result_rows(id=result_id)
    return rows[0]


@admin_router.delete("/results/{result_id}", status_code=204)
async def delete_result_admin(result_id: int, _=Depends(get_current_admin)):
    from app.models.models import Result
    result = await Result.get_or_none(id=result_id)
    if not result:
        raise HTTPException(status_code=404, detail="Result not found")
    await result.delete()
