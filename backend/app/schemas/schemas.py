import uuid
from datetime import datetime
from typing import Optional, Any
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.sanitize import sanitize_guide_html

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

class ModelSubmissionReviewPayload(BaseModel):
    status: str  # "approved" or "rejected"
    admin_notes: Optional[str] = None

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
class StoredFileRead(BaseModel):
    uuid: str
    original_filename: str
    storage_path: str
    mime_type: str
    file_size_bytes: int
    checksum_sha256: str
    status: str
    created_at: datetime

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
    status: str  # "approved" or "rejected"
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
        return v.strip()

class TaskCreate(TaskBase):
    pass

class TaskRead(TaskBase):
    id: int

    model_config = ConfigDict(from_attributes=True)

# ----------------- Metric Schemas -----------------
METRIC_CHOICES = {
    "MSE",
    "MAE",
    "SMAPE",
    "F1",
    "Accuracy",
    "Precision",
    "Recall",
    "MASE",
    "OWA",
}

TASK_METRIC_MAPPING = {
    "long_term_forecasting": {"MSE", "MAE"},
    "short_term_forecasting": {"SMAPE", "MASE", "OWA"},
    "anomaly_detection": {"F1", "Accuracy", "Precision"},
    "classification": {"Accuracy"},
    "imputation": {"MSE", "MAE"},
}

class MetricBase(BaseModel):
    name: str
    higher_is_better: bool

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        name_clean = v.strip()
        if name_clean not in METRIC_CHOICES:
            raise ValueError(f"Metric name must be one of: {', '.join(sorted(METRIC_CHOICES))}")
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
    value: float
    prediction_horizon: Optional[int] = Field(None, ge=0)
    lookback_window: Optional[int] = Field(None, ge=0)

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
from typing import List, Dict, Any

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
    dataset_performance: List[Dict[str, Any]] # e.g. [{"dataset": "ETTh1", "MSE": 0.35}]

class DatasetDetailRead(BaseModel):
    dataset: DatasetRead
    supported_models: List[str]
    leaderboard: List[LeaderboardEntry]

class TaskSummaryEntry(BaseModel):
    task_name: str
    description: str
    model_count: int
    dataset_count: int
    primary_metric: str

class OverallLeaderboardEntry(BaseModel):
    rank: int
    model_name: str
    long_term: Optional[float] = None
    short_term: Optional[float] = None
    imputation: Optional[float] = None
    classification: Optional[float] = None
    anomaly_detection: Optional[float] = None
    overall_score: float
