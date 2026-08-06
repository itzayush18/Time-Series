from tortoise import fields
from tortoise.models import Model as TortoiseModel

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

class Dataset(TortoiseModel):
    id = fields.IntField(primary_key=True)
    name = fields.CharField(max_length=255, unique=True, db_index=True)
    domain = fields.CharField(max_length=255)
    description = fields.TextField(null=True)
    time_series_count = fields.IntField()
    frequency = fields.CharField(max_length=50, default="Hourly")
    variables_count = fields.IntField(default=1)
    content = fields.TextField(null=True)  # Rich HTML guide content for this dataset

    class Meta:
        table = "datasets"

    def __str__(self) -> str:
        return self.name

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

class Result(TortoiseModel):
    id = fields.IntField(primary_key=True)
    model = fields.ForeignKeyField("models.Model", related_name="results", on_delete=fields.CASCADE)
    dataset = fields.ForeignKeyField("models.Dataset", related_name="results", on_delete=fields.CASCADE)
    task = fields.ForeignKeyField("models.Task", related_name="results", on_delete=fields.CASCADE)
    metric = fields.ForeignKeyField("models.Metric", related_name="results", on_delete=fields.CASCADE)
    value = fields.FloatField()
    prediction_horizon = fields.IntField(null=True)
    lookback_window = fields.IntField(null=True)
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


# ─── Admin Users ──────────────────────────────────────────────────────────────

class AdminUser(TortoiseModel):
    """Admin users who can edit site content. superadmin role can manage other admins."""
    id = fields.IntField(primary_key=True)
    username = fields.CharField(max_length=100, unique=True, db_index=True)
    password_hash = fields.CharField(max_length=512)
    role = fields.CharField(max_length=50, default="admin")  # "admin" or "superadmin"
    is_active = fields.BooleanField(default=True)
    created_at = fields.DatetimeField(auto_now_add=True)
    updated_at = fields.DatetimeField(auto_now=True)
    created_by = fields.ForeignKeyField("models.AdminUser", related_name="created_admins", null=True, on_delete=fields.SET_NULL)

    class Meta:
        table = "admin_users"

    def __str__(self) -> str:
        return f"AdminUser({self.username}, {self.role})"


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
