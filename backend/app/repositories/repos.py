from typing import List, Optional
from app.models.models import Model as ORMModel
from app.models.models import Dataset as ORMDataset
from app.models.models import Task as ORMTask
from app.models.models import Metric as ORMMetric
from app.models.models import Result as ORMResult

from app.schemas import (
    ModelCreate, ModelRead,
    DatasetCreate, DatasetRead,
    TaskCreate, TaskRead,
    MetricCreate, MetricRead,
    ResultRead
)

class ModelRepository:
    @staticmethod
    async def create(schema: ModelCreate) -> ModelRead:
        orm_model = await ORMModel.create(**schema.model_dump())
        return ModelRead.model_validate(orm_model)

    @staticmethod
    async def get_all() -> List[ModelRead]:
        orm_models = await ORMModel.all().order_by("name")
        return [ModelRead.model_validate(m) for m in orm_models]

    @staticmethod
    async def get_by_name(name: str) -> Optional[ModelRead]:
        orm_model = await ORMModel.filter(name=name).first()
        if not orm_model:
            return None
        return ModelRead.model_validate(orm_model)

class DatasetRepository:
    @staticmethod
    async def create(schema: DatasetCreate) -> DatasetRead:
        orm_model = await ORMDataset.create(**schema.model_dump())
        await orm_model.fetch_related("file")
        return DatasetRead.model_validate(orm_model)

    @staticmethod
    async def get_all() -> List[DatasetRead]:
        orm_models = await ORMDataset.filter(is_published=True, approval_status="approved").prefetch_related("file").order_by("name")
        return [DatasetRead.model_validate(d) for d in orm_models]

    @staticmethod
    async def get_by_name(name: str) -> Optional[DatasetRead]:
        orm_model = await ORMDataset.filter(name=name, is_published=True, approval_status="approved").prefetch_related("file").first()
        if not orm_model:
            return None
        return DatasetRead.model_validate(orm_model)

class TaskRepository:
    @staticmethod
    async def create(schema: TaskCreate) -> TaskRead:
        orm_model = await ORMTask.create(**schema.model_dump())
        return TaskRead.model_validate(orm_model)

    @staticmethod
    async def get_all() -> List[TaskRead]:
        # id order, matching task_metrics.task_configs(), so the built-in tasks
        # keep their canonical order everywhere and new ones append.
        orm_models = await ORMTask.all().order_by("id")
        return [TaskRead.model_validate(t) for t in orm_models]

    @staticmethod
    async def get_by_name(name: str) -> Optional[TaskRead]:
        orm_model = await ORMTask.filter(name=name).first()
        if not orm_model:
            return None
        return TaskRead.model_validate(orm_model)

    @staticmethod
    async def create_if_not_exists(name: str, description: str) -> TaskRead:
        orm_model, created = await ORMTask.get_or_create(
            name=name,
            defaults={"description": description}
        )
        return TaskRead.model_validate(orm_model)

class MetricRepository:
    @staticmethod
    async def create(schema: MetricCreate) -> MetricRead:
        orm_model = await ORMMetric.create(**schema.model_dump())
        return MetricRead.model_validate(orm_model)

    @staticmethod
    async def get_all() -> List[MetricRead]:
        orm_models = await ORMMetric.all().order_by("name")
        return [MetricRead.model_validate(m) for m in orm_models]

    @staticmethod
    async def get_by_name(name: str) -> Optional[MetricRead]:
        orm_model = await ORMMetric.filter(name=name).first()
        if not orm_model:
            return None
        return MetricRead.model_validate(orm_model)

    @staticmethod
    async def create_if_not_exists(name: str, higher_is_better: bool) -> MetricRead:
        orm_model, created = await ORMMetric.get_or_create(
            name=name,
            defaults={"higher_is_better": higher_is_better}
        )
        return MetricRead.model_validate(orm_model)

class ResultRepository:
    @staticmethod
    async def create(
        model_id: int,
        dataset_id: int,
        task_id: int,
        metric_id: int,
        value: float,
        prediction_horizon: Optional[int] = None,
        lookback_window: Optional[int] = None,
        mask_rate: Optional[float] = None,
        run_id: Optional[str] = None,
        provenance: Optional[dict] = None,
    ) -> ResultRead:
        existing = await ORMResult.filter(
            model_id=model_id,
            dataset_id=dataset_id,
            task_id=task_id,
            metric_id=metric_id,
            prediction_horizon=prediction_horizon,
            lookback_window=lookback_window,
            mask_rate=mask_rate,
            run_id=run_id,
        ).first()

        if existing:
            existing.value = value
            existing.provenance = provenance
            await existing.save()
            orm_model = existing
        else:
            orm_model = await ORMResult.create(
                model_id=model_id,
                dataset_id=dataset_id,
                task_id=task_id,
                metric_id=metric_id,
                value=value,
                prediction_horizon=prediction_horizon,
                lookback_window=lookback_window,
                mask_rate=mask_rate,
                run_id=run_id,
                provenance=provenance,
            )
        await orm_model.fetch_related("model", "dataset", "dataset__file", "task", "metric")
        return ResultRead.model_validate(orm_model)

    @staticmethod
    async def get_all_filtered(
        task_id: int,
        dataset_id: int,
        metric_id: int,
    ) -> List[ResultRead]:
        orm_models = await ORMResult.filter(
            task_id=task_id,
            dataset_id=dataset_id,
            metric_id=metric_id,
        ).prefetch_related("model", "dataset", "dataset__file", "task", "metric")
        return [ResultRead.model_validate(r) for r in orm_models]

    @staticmethod
    async def get_all(
        model_id: Optional[int] = None,
        dataset_id: Optional[int] = None,
        task_id: Optional[int] = None,
        metric_id: Optional[int] = None,
    ) -> List[ResultRead]:
        filters = {}
        if model_id is not None:
            filters["model_id"] = model_id
        if dataset_id is not None:
            filters["dataset_id"] = dataset_id
        if task_id is not None:
            filters["task_id"] = task_id
        if metric_id is not None:
            filters["metric_id"] = metric_id
        orm_models = await ORMResult.filter(**filters).prefetch_related("model", "dataset", "dataset__file", "task", "metric")
        return [ResultRead.model_validate(r) for r in orm_models]
