from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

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

# ----------------- Dataset Schemas -----------------
class DatasetBase(BaseModel):
    name: str
    domain: str
    description: Optional[str] = None
    time_series_count: int = Field(..., ge=0)
    frequency: str = "Hourly"
    variables_count: int = Field(1, ge=0)

    @field_validator("name", "domain")
    @classmethod
    def validate_strings(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("String fields cannot be empty or whitespace")
        return v.strip()

class DatasetCreate(DatasetBase):
    pass

class DatasetRead(DatasetBase):
    id: int

    model_config = ConfigDict(from_attributes=True)

# ----------------- Task Schemas -----------------
TASK_CHOICES = {
    "long_term_forecasting",
    "short_term_forecasting",
    "imputation",
    "anomaly_detection",
    "classification",
}

class TaskBase(BaseModel):
    name: str
    description: Optional[str] = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        name_clean = v.strip()
        if name_clean not in TASK_CHOICES:
            raise ValueError(f"Task name must be one of: {', '.join(sorted(TASK_CHOICES))}")
        return name_clean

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
