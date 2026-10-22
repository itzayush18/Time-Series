import re
import uuid
from datetime import datetime
from typing import Annotated, Any, Dict, List, Literal, Optional
from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.auth import MAX_PASSWORD_BYTES
from app.sanitize import is_safe_url, sanitize_guide_html

# ----------------- Account Schemas -----------------
# Passwords and profile fields are declared with the types below, so the rules
# have one home instead of one copy per route.

MIN_PASSWORD_LENGTH = 12


def _assert_strong_password(v: str) -> str:
    missing = []
    if len(v) < MIN_PASSWORD_LENGTH:
        missing.append(f"at least {MIN_PASSWORD_LENGTH} characters")
    if not re.search(r"[a-z]", v):
        missing.append("a lowercase letter")
    if not re.search(r"[A-Z]", v):
        missing.append("an uppercase letter")
    if not re.search(r"\d", v):
        missing.append("a digit")
    if not re.search(r"[^A-Za-z0-9]", v):
        missing.append("a symbol")
    if missing:
        raise ValueError("Password must contain " + ", ".join(missing))
    return v


def _clean_required_text(v: str) -> str:
    v = v.strip()
    if len(v) < 2:
        raise ValueError("This field is required")
    return v


def _clean_optional_url(v: Optional[str]) -> Optional[str]:
    # An untouched form field arrives as "", which is NULL rather than an error.
    # is_safe_url keeps `javascript:` out of the profile links we render.
    v = (v or "").strip()
    if not v:
        return None
    if not is_safe_url(v):
        raise ValueError("Must be a http:// or https:// URL")
    return v


StrongPassword = Annotated[
    str, Field(max_length=MAX_PASSWORD_BYTES), AfterValidator(_assert_strong_password)
]
RequiredText = Annotated[str, Field(max_length=255), AfterValidator(_clean_required_text)]
OptionalUrl = Annotated[Optional[str], Field(max_length=512), AfterValidator(_clean_optional_url)]
# Lowercased, or the unique index on users.email misses a re-registration that
# differs only in case.
NormalisedEmail = Annotated[
    EmailStr, Field(max_length=254), AfterValidator(lambda v: v.strip().lower())
]


class UserProfileIn(BaseModel):
    """Who the account belongs to. Shared by signup and admin-side creation."""
    full_name: RequiredText
    email: NormalisedEmail
    education: RequiredText
    phone: Optional[str] = Field(None, max_length=50)
    linkedin_url: OptionalUrl = None
    github_url: OptionalUrl = None


class UserAccountCreate(UserProfileIn):
    username: str = Field(min_length=3, max_length=100)
    password: StrongPassword


class UserAccountRead(BaseModel):
    id: int
    username: str
    role: str
    is_active: bool
    full_name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    education: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ----------------- Model Schemas -----------------
class ModelBase(BaseModel):
    name: str
    description: Optional[str] = None
    paper_url: Optional[str] = None
    github_url: Optional[str] = None
    publication_year: Optional[int] = None
    paper_title: Optional[str] = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Name cannot be empty or whitespace")
        return v.strip()

class ModelCreate(ModelBase):
    pass

class ModelRead(ModelBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

# ----------------- Model Submission Schemas -----------------
class ModelSubmissionBase(BaseModel):
    name: str
    description: Optional[str] = None
    paper_url: Optional[str] = None
    github_url: Optional[str] = None
    paper_title: Optional[str] = None
    authors: Optional[list[str]] = None
    publication_year: Optional[int] = None
    tags: Optional[list[str]] = None
    supported_tasks: Optional[list[str]] = None
    content: Optional[str] = None  # Rich HTML documentation

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Name cannot be empty or whitespace")
        return v.strip()

    @field_validator("content")
    @classmethod
    def clean_content(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_guide_html(v)

class ModelSubmissionCreate(ModelSubmissionBase):
    file_uuid: Optional[str] = None

class ModelSubmissionUpdate(ModelSubmissionBase):
    file_uuid: Optional[str] = None

class ModelDeletionRequestPayload(BaseModel):
    reason: Optional[str] = None

class ModelSubmissionReviewPayload(BaseModel):
    status: Literal["approved", "rejected", "deletion_approved", "deletion_rejected"]
    admin_notes: Optional[str] = None
    supported_tasks: Optional[list[str]] = None  # Admin can override tasks during review

class ModelAuditLogRead(BaseModel):
    uuid: str
    action: str
    performed_by_username: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime

    @field_validator("uuid", mode="before")
    @classmethod
    def convert_uuid(cls, v: Any) -> Any:
        if isinstance(v, uuid.UUID):
            return str(v)
        return v

    model_config = ConfigDict(from_attributes=True)

class ModelSubmissionRead(ModelSubmissionBase):
    id: int
    uuid: str
    approval_status: str = "pending"
    is_published: bool = False
    file_uuid: Optional[str] = None
    file: Optional["StoredFileRead"] = None
    submitted_by_username: Optional[str] = None
    reviewed_by_username: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    admin_notes: Optional[str] = None
    created_at: Optional[datetime] = None

    @field_validator("uuid", "file_uuid", mode="before")
    @classmethod
    def convert_uuid(cls, v: Any) -> Any:
        if v is None:
            return None
        if isinstance(v, uuid.UUID):
            return str(v)
        return str(v)

    @field_validator("file", mode="before")
    @classmethod
    def validate_file_relation(cls, v: Any) -> Any:
        if v is None:
            return None
        if not hasattr(v, "original_filename") or not hasattr(v, "checksum_sha256"):
            return None
        return v

    model_config = ConfigDict(from_attributes=True)

# ----------------- Stored File Schemas -----------------
class UploadChecks(BaseModel):
    checked: list[str]
    warnings: list[str]
    scope: str


class StoredFileRead(BaseModel):
    uuid: str
    original_filename: str
    storage_path: str
    mime_type: str
    file_size_bytes: int
    checksum_sha256: str
    status: str
    created_at: datetime
    upload_checks: Optional[UploadChecks] = None

    @field_validator("uuid", mode="before")
    @classmethod
    def convert_uuid(cls, v: Any) -> Any:
        if isinstance(v, uuid.UUID):
            return str(v)
        return v

    model_config = ConfigDict(from_attributes=True)

# ----------------- Dataset Schemas -----------------
class DatasetBase(BaseModel):
    name: str
    domain: str
    description: Optional[str] = None
    time_series_count: int = Field(0, ge=0)
    frequency: str = "Hourly"
    variables_count: int = Field(1, ge=0)
    content: Optional[str] = None  # Rich HTML guide content

    # Research Metadata
    license: Optional[str] = None
    citation: Optional[str] = None
    doi: Optional[str] = None
    homepage: Optional[str] = None
    paper_url: Optional[str] = None
    authors: Optional[list[str]] = None
    publication_year: Optional[int] = None
    tags: Optional[list[str]] = None
    supported_tasks: Optional[list[str]] = None

    @field_validator("name", "domain")
    @classmethod
    def validate_strings(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("String fields cannot be empty or whitespace")
        return v.strip()

    # Runs on submit and register (untrusted authors) and on read, so rows that
    # predate this validator are also cleaned before they reach a browser.
    @field_validator("content")
    @classmethod
    def clean_content(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_guide_html(v)

class DatasetCreate(DatasetBase):
    file_uuid: Optional[str] = None

class DatasetSubmissionCreate(DatasetBase):
    file_uuid: Optional[str] = None

class DatasetReviewPayload(BaseModel):
    status: Literal["approved", "rejected"]
    admin_notes: Optional[str] = None

class DatasetAuditLogRead(BaseModel):
    uuid: str
    action: str
    performed_by_username: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime

    @field_validator("uuid", mode="before")
    @classmethod
    def convert_uuid(cls, v: Any) -> Any:
        if isinstance(v, uuid.UUID):
            return str(v)
        return v

    model_config = ConfigDict(from_attributes=True)

class DuplicateWarning(BaseModel):
    match_type: str  # "MATCH_CHECKSUM" | "MATCH_NAME" | "MATCH_DOI" | "MATCH_HOMEPAGE"
    existing_dataset_name: str
    existing_dataset_uuid: str
    message: str

class DatasetRead(DatasetBase):
    id: int
    uuid: str
    approval_status: str = "approved"
    is_published: bool = True
    file_uuid: Optional[str] = None
    file: Optional[StoredFileRead] = None
    submitted_by_username: Optional[str] = None
    reviewed_by_username: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    admin_notes: Optional[str] = None
    created_at: Optional[datetime] = None

    @field_validator("uuid", "file_uuid", mode="before")
    @classmethod
    def convert_uuid(cls, v: Any) -> Any:
        if v is None:
            return None
        if isinstance(v, uuid.UUID):
            return str(v)
        return str(v)

    @field_validator("file", mode="before")
    @classmethod
    def validate_file_relation(cls, v: Any) -> Any:
        if v is None:
            return None
        if not hasattr(v, "original_filename") or not hasattr(v, "checksum_sha256"):
            return None
        return v

    model_config = ConfigDict(from_attributes=True)

# ----------------- Task Schemas -----------------
class TaskBase(BaseModel):
    name: str
    description: Optional[str] = None
    content: Optional[str] = None  # Rich HTML guide content

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Name cannot be empty or whitespace")
        return v.strip()

    # Task guide HTML is admin-authored and rendered raw on the public guide
    # pages, so it needs the same scrub as DatasetBase.content.
    @field_validator("content")
    @classmethod
    def clean_content(cls, v: Optional[str]) -> Optional[str]:
        return sanitize_guide_html(v)

class TaskCreate(TaskBase):
    pass

class TaskRead(TaskBase):
    id: int

    model_config = ConfigDict(from_attributes=True)

class MetricConfigRead(BaseModel):
    """One metric as configured for a task."""
    name: str
    higher_is_better: bool
    is_primary: bool = False

class TaskConfigRead(BaseModel):
    """A task plus the metrics it accepts — what the frontend needs so its task
    and metric tables stop being hardcoded arrays."""
    id: int
    name: str
    description: Optional[str] = None
    metrics: List["MetricConfigRead"] = []
    primary_metric: Optional[str] = None

class TaskMetricWrite(BaseModel):
    metric_name: str
    is_primary: bool = False

# ----------------- Metric Schemas -----------------
class MetricBase(BaseModel):
    name: str
    higher_is_better: bool

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        # Deliberately not an allowlist: an admin adding a metric through the
        # panel must be able to name it. Which metrics a task accepts is data
        # now, in the task_metrics table, not a literal here.
        name_clean = v.strip()
        if not name_clean:
            raise ValueError("Metric name cannot be empty or whitespace")
        if len(name_clean) > 100:
            raise ValueError("Metric name must be at most 100 characters")
        return name_clean

class MetricCreate(MetricBase):
    pass

class MetricRead(MetricBase):
    id: int

    model_config = ConfigDict(from_attributes=True)

# ----------------- Result Schemas -----------------
class ResultCreate(BaseModel):
    model_name: str
    dataset_name: str
    task_name: str
    metric_name: str
    # NaN/Infinity are valid JSON floats to Pydantic but Starlette refuses to
    # serialise them, so one stored NaN would 500 every leaderboard response.
    value: float = Field(..., allow_inf_nan=False)
    prediction_horizon: Optional[int] = Field(None, ge=0, le=1_000_000)
    lookback_window: Optional[int] = Field(None, ge=0, le=1_000_000)
    mask_rate: Optional[float] = Field(None, gt=0, lt=1, allow_inf_nan=False)
    run_id: Optional[str] = Field(None, pattern=r"^[a-f0-9]{64}$")
    provenance: Optional[Dict[str, Any]] = None

    @field_validator("model_name", "dataset_name", "task_name", "metric_name")
    @classmethod
    def validate_names(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Name fields cannot be empty or whitespace")
        return v.strip()

class ResultRead(BaseModel):
    id: int
    value: float
    prediction_horizon: Optional[int] = None
    lookback_window: Optional[int] = None
    mask_rate: Optional[float] = None
    run_id: Optional[str] = None
    provenance: Optional[Dict[str, Any]] = None
    created_at: datetime
    model: ModelRead
    dataset: DatasetRead
    task: TaskRead
    metric: MetricRead

    model_config = ConfigDict(from_attributes=True)

# ----------------- Leaderboard Schemas -----------------
class LeaderboardEntry(BaseModel):
    rank: int
    model_name: str
    score: float
    dataset_name: str
    prediction_horizon: Optional[int] = None
    lookback_window: Optional[int] = None

# ----------------- Custom Detail & Summary Schemas -----------------

class ModelPerformanceEntry(BaseModel):
    task_name: str
    dataset_name: str
    metric_name: str
    value: float
    rank: int

class ModelDetailRead(BaseModel):
    model: ModelRead
    supported_tasks: List[str]
    benchmark_scores: List[ModelPerformanceEntry]

class DatasetDetailRead(BaseModel):
    dataset: DatasetRead
    supported_models: List[str]
    leaderboard: List[LeaderboardEntry]

class TaskSummaryEntry(BaseModel):
    task_name: str
    description: str
    model_count: int
    dataset_count: int
    # Every metric the task accepts, ranking metric first — not just one.
    metrics: List[str] = []

class OverallLeaderboardEntry(BaseModel):
    rank: int
    model_name: str
    # Both keyed by task name, so a task added through the admin panel appears
    # here without a schema change. `scores` holds the ranking metric only;
    # `metric_scores` holds every metric the task has results for, in the order
    # task_metrics lists them.
    scores: Dict[str, Optional[float]] = {}
    metric_scores: Dict[str, Dict[str, float]] = {}
    supported_tasks: List[str] = []
    overall_score: float
