import uuid
from tortoise import fields
from tortoise.models import Model as TortoiseModel


class EvaluationJob(TortoiseModel):
    uuid = fields.UUIDField(primary_key=True, default=uuid.uuid4)
    submission = fields.ForeignKeyField("models.ModelSubmission", related_name="evaluations", on_delete=fields.CASCADE)
    requested_by = fields.ForeignKeyField("models.User", related_name="evaluations", null=True, on_delete=fields.SET_NULL)
    status = fields.CharField(max_length=20, default="queued", db_index=True)
    specification = fields.JSONField()
    lease_hash = fields.CharField(max_length=64, null=True)
    lease_expires_at = fields.DatetimeField(null=True)
    attempts = fields.IntField(default=0)
    error = fields.TextField(null=True)
    report_hash = fields.CharField(max_length=64, null=True)
    result_payload = fields.JSONField(null=True)
    reviewed_by = fields.ForeignKeyField("models.User", related_name="reviewed_evaluations", null=True, on_delete=fields.SET_NULL)
    reviewed_at = fields.DatetimeField(null=True)
    review_notes = fields.TextField(null=True)
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    class Meta:
        table = "evaluation_jobs"

class Model(TortoiseModel):
    id = fields.IntField(primary_key=True)
    name = fields.CharField(max_length=255, unique=True, db_index=True)
    description = fields.TextField(null=True)
    paper_url = fields.CharField(max_length=512, null=True)
    github_url = fields.CharField(max_length=512, null=True)
    publication_year = fields.IntField(null=True)
    paper_title = fields.CharField(max_length=512, null=True)
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "models"

    def __str__(self) -> str:
        return self.name

class StoredFile(TortoiseModel):
    uuid = fields.UUIDField(primary_key=True, default=uuid.uuid4)
    original_filename = fields.CharField(max_length=255)
    storage_path = fields.CharField(max_length=512)
    mime_type = fields.CharField(max_length=100)
    file_size_bytes = fields.BigIntField()
    checksum_sha256 = fields.CharField(max_length=64, db_index=True)
    status = fields.CharField(max_length=50, default="temp")  # "temp", "published", "cleanup_pending", "deleted"
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "stored_files"

    def __str__(self) -> str:
        return f"StoredFile({self.original_filename}, {self.checksum_sha256[:8]})"

class Dataset(TortoiseModel):
    id = fields.IntField(primary_key=True)
    uuid = fields.UUIDField(default=uuid.uuid4, unique=True, db_index=True)
    name = fields.CharField(max_length=255, db_index=True)
    domain = fields.CharField(max_length=255)
    description = fields.TextField(null=True)
    time_series_count = fields.IntField(default=0)
    frequency = fields.CharField(max_length=50, default="Hourly")
    variables_count = fields.IntField(default=1)
    content = fields.TextField(null=True)  # Rich HTML guide content for this dataset

    # Extended Research Metadata
    license = fields.CharField(max_length=100, null=True)
    citation = fields.TextField(null=True)
    doi = fields.CharField(max_length=255, null=True, db_index=True)
    homepage = fields.CharField(max_length=512, null=True)
    paper_url = fields.CharField(max_length=512, null=True)
    authors = fields.JSONField(null=True)
    publication_year = fields.IntField(null=True)
    tags = fields.JSONField(null=True)
    supported_tasks = fields.JSONField(null=True)

    # File & Approval Lifecycle
    file = fields.ForeignKeyField("models.StoredFile", related_name="datasets", null=True, on_delete=fields.SET_NULL)
    # The catalogue corpus in object storage, populated by app/r2_sync.py, as
    # opposed to `file` above which is the single upload from a user submission.
    # Many-to-many: datasets have several files, and the M4 metadata/baseline
    # files are shared by all six M4 subsets.
    stored_files = fields.ManyToManyField(
        "models.StoredFile", related_name="linked_datasets", through="dataset_files"
    )
    approval_status = fields.CharField(max_length=50, default="approved")  # "pending", "approved", "rejected"
    is_published = fields.BooleanField(default=True)  # False for user submissions until approved
    submitted_by = fields.ForeignKeyField("models.User", related_name="submitted_datasets", null=True, on_delete=fields.SET_NULL)
    reviewed_by = fields.ForeignKeyField("models.User", related_name="reviewed_datasets", null=True, on_delete=fields.SET_NULL)
    reviewed_at = fields.DatetimeField(null=True)
    admin_notes = fields.TextField(null=True)
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    class Meta:
        table = "datasets"

    def __str__(self) -> str:
        return self.name

class DatasetAuditLog(TortoiseModel):
    uuid = fields.UUIDField(primary_key=True, default=uuid.uuid4)
    dataset = fields.ForeignKeyField("models.Dataset", related_name="audit_logs", on_delete=fields.CASCADE)
    action = fields.CharField(max_length=50)  # "submitted", "approved", "rejected", "updated", "unpublished"
    performed_by = fields.ForeignKeyField("models.User", related_name="dataset_actions", on_delete=fields.SET_NULL, null=True)
    notes = fields.TextField(null=True)
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "dataset_audit_logs"

    def __str__(self) -> str:
        return f"DatasetAuditLog({self.action}, {self.created_at})"


class ModelSubmission(TortoiseModel):
    """User-submitted model proposals awaiting admin review."""
    id = fields.IntField(primary_key=True)
    uuid = fields.UUIDField(default=uuid.uuid4, unique=True, db_index=True)
    name = fields.CharField(max_length=255, db_index=True)
    description = fields.TextField(null=True)
    paper_url = fields.CharField(max_length=512, null=True)
    github_url = fields.CharField(max_length=512, null=True)
    paper_title = fields.CharField(max_length=512, null=True)
    authors = fields.JSONField(null=True)
    publication_year = fields.IntField(null=True)
    tags = fields.JSONField(null=True)
    supported_tasks = fields.JSONField(null=True)
    content = fields.TextField(null=True)  # Rich HTML description / docs

    # File & Approval Lifecycle
    file = fields.ForeignKeyField("models.StoredFile", related_name="model_submissions", null=True, on_delete=fields.SET_NULL)
    approval_status = fields.CharField(max_length=50, default="pending")  # "pending", "approved", "rejected"
    is_published = fields.BooleanField(default=False)
    submitted_by = fields.ForeignKeyField("models.User", related_name="submitted_models", null=True, on_delete=fields.SET_NULL)
    reviewed_by = fields.ForeignKeyField("models.User", related_name="reviewed_models", null=True, on_delete=fields.SET_NULL)
    reviewed_at = fields.DatetimeField(null=True)
    admin_notes = fields.TextField(null=True)
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    class Meta:
        table = "model_submissions"

    def __str__(self) -> str:
        return f"ModelSubmission({self.name}, {self.approval_status})"


class ModelSubmissionAuditLog(TortoiseModel):
    uuid = fields.UUIDField(primary_key=True, default=uuid.uuid4)
    model_submission = fields.ForeignKeyField("models.ModelSubmission", related_name="audit_logs", on_delete=fields.CASCADE)
    action = fields.CharField(max_length=50)  # "submitted", "approved", "rejected"
    performed_by = fields.ForeignKeyField("models.User", related_name="model_submission_actions", on_delete=fields.SET_NULL, null=True)
    notes = fields.TextField(null=True)
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "model_submission_audit_logs"

    def __str__(self) -> str:
        return f"ModelSubmissionAuditLog({self.action}, {self.created_at})"



class Task(TortoiseModel):
    id = fields.IntField(primary_key=True)
    name = fields.CharField(max_length=100, unique=True, db_index=True)
    description = fields.TextField(null=True)
    content = fields.TextField(null=True)  # Rich HTML guide content for this task

    class Meta:
        table = "tasks"

    def __str__(self) -> str:
        return self.name

class Metric(TortoiseModel):
    id = fields.IntField(primary_key=True)
    name = fields.CharField(max_length=100, unique=True, db_index=True)
    higher_is_better = fields.BooleanField()

    class Meta:
        table = "metrics"

    def __str__(self) -> str:
        return self.name


class TaskMetric(TortoiseModel):
    """Which metrics a task accepts, and which one drives its ranking.

    This replaces the TASK_METRIC_MAPPING / task_primary_metric dict literals so
    a task or metric added through the admin panel is usable immediately. Each
    task/metric association is stored independently and managed through the API.

    A task with no rows here accepts any metric — an admin should not have to
    configure this before results can be recorded.
    """
    id = fields.IntField(primary_key=True)
    task = fields.ForeignKeyField("models.Task", related_name="task_metrics", on_delete=fields.CASCADE)
    metric = fields.ForeignKeyField("models.Metric", related_name="task_metrics", on_delete=fields.CASCADE)
    is_primary = fields.BooleanField(default=False)  # the metric the leaderboard ranks on
    sort_order = fields.IntField(default=0)

    class Meta:
        table = "task_metrics"
        unique_together = (("task", "metric"),)

    def __str__(self) -> str:
        return f"TaskMetric(task={self.task_id}, metric={self.metric_id}, primary={self.is_primary})"

class Result(TortoiseModel):
    id = fields.IntField(primary_key=True)
    model = fields.ForeignKeyField("models.Model", related_name="results", on_delete=fields.CASCADE)
    dataset = fields.ForeignKeyField("models.Dataset", related_name="results", on_delete=fields.CASCADE)
    task = fields.ForeignKeyField("models.Task", related_name="results", on_delete=fields.CASCADE)
    metric = fields.ForeignKeyField("models.Metric", related_name="results", on_delete=fields.CASCADE)
    value = fields.FloatField()
    prediction_horizon = fields.IntField(null=True)
    lookback_window = fields.IntField(null=True)
    mask_rate = fields.FloatField(null=True)
    run_id = fields.CharField(max_length=64, null=True)
    provenance = fields.JSONField(null=True)
    created_at = fields.DatetimeField(auto_now_add=True)

    class Meta:
        table = "results"

    def __str__(self) -> str:
        return f"Result(model={self.model_id}, dataset={self.dataset_id}, value={self.value})"


# ─── CMS: Page Content ───────────────────────────────────────────────────────

class PageContent(TortoiseModel):
    """Stores rich-text (HTML) content for guide pages and dataset pages."""
    id = fields.IntField(primary_key=True)
    slug = fields.CharField(max_length=255, unique=True, db_index=True)
    title = fields.CharField(max_length=512)
    content = fields.TextField()  # HTML from Tiptap
    breadcrumb_label = fields.CharField(max_length=255, null=True)
    sort_order = fields.IntField(default=0)
    is_published = fields.BooleanField(default=True)
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    class Meta:
        table = "page_content"

    def __str__(self) -> str:
        return f"PageContent({self.slug})"


class SiteSetting(TortoiseModel):
    """Key-value store for site-wide settings editable by admins."""
    id = fields.IntField(primary_key=True)
    key = fields.CharField(max_length=100, unique=True, db_index=True)
    value = fields.TextField()
    description = fields.CharField(max_length=512, null=True)
    updated_at = fields.DatetimeField(auto_now=True)

    class Meta:
        table = "site_settings"

    def __str__(self) -> str:
        return f"SiteSetting({self.key})"


# ─── Users ────────────────────────────────────────────────────────────────────

class User(TortoiseModel):
    """All users including regular users, admins, and superadmins."""
    id = fields.IntField(primary_key=True)
    username = fields.CharField(max_length=100, unique=True, db_index=True)
    password_hash = fields.CharField(max_length=512)
    role = fields.CharField(max_length=50, default="user")  # "user", "admin", or "superadmin"
    is_active = fields.BooleanField(default=True)
    # Profile. Nullable because accounts predate these columns; the API requires
    # name, email and education on every account created from now on.
    full_name = fields.CharField(max_length=255, null=True)
    email = fields.CharField(max_length=254, null=True, unique=True)
    phone = fields.CharField(max_length=50, null=True)
    education = fields.CharField(max_length=255, null=True)
    linkedin_url = fields.CharField(max_length=512, null=True)
    github_url = fields.CharField(max_length=512, null=True)
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)
    created_by = fields.ForeignKeyField("models.User", related_name="created_users", null=True, on_delete=fields.SET_NULL)

    class Meta:
        table = "users"

    def __str__(self) -> str:
        return f"User({self.username}, {self.role})"


class ResearchPaper(TortoiseModel):
    """Stores research paper entries editable by admins and listed on the public site."""
    id = fields.IntField(primary_key=True)
    title = fields.CharField(max_length=512)
    url = fields.CharField(max_length=512)
    code = fields.CharField(max_length=512, null=True)
    venue = fields.CharField(max_length=255, null=True)
    category = fields.CharField(max_length=255, default="Time Series Forecasting")
    starred = fields.BooleanField(default=False)
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)

    class Meta:
        table = "research_papers"

    def __str__(self) -> str:
        return f"ResearchPaper({self.title})"
