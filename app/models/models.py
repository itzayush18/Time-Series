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

    class Meta:
        table = "datasets"

    def __str__(self) -> str:
        return self.name

class Task(TortoiseModel):
    id = fields.IntField(primary_key=True)
    name = fields.CharField(max_length=100, unique=True, db_index=True)
    description = fields.TextField(null=True)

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
