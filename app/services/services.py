from typing import List, Dict, Optional
from app.repositories.repos import (
    ModelRepository,
    DatasetRepository,
    TaskRepository,
    MetricRepository,
    ResultRepository,
)
from app.schemas import (
    ModelCreate, ModelRead,
    DatasetCreate, DatasetRead,
    TaskRead,
    ResultCreate, ResultRead,
    LeaderboardEntry,
    TASK_METRIC_MAPPING
)

class ModelService:
    def __init__(self, model_repo: ModelRepository = ModelRepository()) -> None:
        self.model_repo = model_repo

    async def register_model(self, schema: ModelCreate) -> ModelRead:
        existing = await self.model_repo.get_by_name(schema.name)
        if existing:
            raise ValueError(f"Model with name '{schema.name}' already registered.")
        return await self.model_repo.create(schema)

    async def list_models(self) -> List[ModelRead]:
        return await self.model_repo.get_all()

class DatasetService:
    def __init__(self, dataset_repo: DatasetRepository = DatasetRepository()) -> None:
        self.dataset_repo = dataset_repo

    async def register_dataset(self, schema: DatasetCreate) -> DatasetRead:
        existing = await self.dataset_repo.get_by_name(schema.name)
        if existing:
            raise ValueError(f"Dataset with name '{schema.name}' already registered.")
        return await self.dataset_repo.create(schema)

    async def list_datasets(self) -> List[DatasetRead]:
        return await self.dataset_repo.get_all()

class TaskService:
    def __init__(self, task_repo: TaskRepository = TaskRepository()) -> None:
        self.task_repo = task_repo

    async def list_tasks(self) -> List[TaskRead]:
        return await self.task_repo.get_all()

class ResultService:
    def __init__(
        self,
        result_repo: ResultRepository = ResultRepository(),
        model_repo: ModelRepository = ModelRepository(),
        dataset_repo: DatasetRepository = DatasetRepository(),
        task_repo: TaskRepository = TaskRepository(),
        metric_repo: MetricRepository = MetricRepository(),
    ) -> None:
        self.result_repo = result_repo
        self.model_repo = model_repo
        self.dataset_repo = dataset_repo
        self.task_repo = task_repo
        self.metric_repo = metric_repo

    async def submit_result(self, schema: ResultCreate) -> ResultRead:
        model = await self.model_repo.get_by_name(schema.model_name)
        if not model:
            raise ValueError(f"Model with name '{schema.model_name}' does not exist.")

        dataset = await self.dataset_repo.get_by_name(schema.dataset_name)
        if not dataset:
            raise ValueError(f"Dataset with name '{schema.dataset_name}' does not exist.")

        task = await self.task_repo.get_by_name(schema.task_name)
        if not task:
            raise ValueError(f"Task with name '{schema.task_name}' does not exist.")

        metric = await self.metric_repo.get_by_name(schema.metric_name)
        if not metric:
            raise ValueError(f"Metric with name '{schema.metric_name}' does not exist.")

        allowed_metrics = TASK_METRIC_MAPPING.get(schema.task_name)
        if allowed_metrics is None or schema.metric_name not in allowed_metrics:
            raise ValueError(
                f"Metric '{schema.metric_name}' is not allowed for task '{schema.task_name}'."
            )

        return await self.result_repo.create(
            model_id=model.id,
            dataset_id=dataset.id,
            task_id=task.id,
            metric_id=metric.id,
            value=schema.value,
            prediction_horizon=schema.prediction_horizon,
            lookback_window=schema.lookback_window,
        )

class RankingService:
    def __init__(
        self,
        result_repo: ResultRepository = ResultRepository(),
        dataset_repo: DatasetRepository = DatasetRepository(),
        task_repo: TaskRepository = TaskRepository(),
        metric_repo: MetricRepository = MetricRepository(),
    ) -> None:
        self.result_repo = result_repo
        self.dataset_repo = dataset_repo
        self.task_repo = task_repo
        self.metric_repo = metric_repo

    async def get_leaderboard(
        self,
        task_name: str,
        dataset_name: str,
        metric_name: str,
    ) -> List[LeaderboardEntry]:
        task = await self.task_repo.get_by_name(task_name)
        if not task:
            raise ValueError(f"Task with name '{task_name}' does not exist.")

        dataset = await self.dataset_repo.get_by_name(dataset_name)
        if not dataset:
            raise ValueError(f"Dataset with name '{dataset_name}' does not exist.")

        metric = await self.metric_repo.get_by_name(metric_name)
        if not metric:
            raise ValueError(f"Metric with name '{metric_name}' does not exist.")

        allowed_metrics = TASK_METRIC_MAPPING.get(task_name)
        if allowed_metrics is None or metric_name not in allowed_metrics:
            raise ValueError(
                f"Metric '{metric_name}' is not allowed for task '{task_name}'."
            )

        results = await self.result_repo.get_all_filtered(
            task_id=task.id,
            dataset_id=dataset.id,
            metric_id=metric.id,
        )

        best_results: Dict[str, ResultRead] = {}
        higher_is_better = metric.higher_is_better

        for res in results:
            m_name = res.model.name
            if m_name not in best_results:
                best_results[m_name] = res
            else:
                existing_val = best_results[m_name].value
                new_val = res.value
                if higher_is_better:
                    if new_val > existing_val:
                        best_results[m_name] = res
                else:
                    if new_val < existing_val:
                        best_results[m_name] = res

        sorted_results = list(best_results.values())
        sorted_results.sort(key=lambda r: r.value, reverse=higher_is_better)

        leaderboard: List[LeaderboardEntry] = []
        for index, res in enumerate(sorted_results, start=1):
            leaderboard.append(
                LeaderboardEntry(
                    rank=index,
                    model_name=res.model.name,
                    score=res.value,
                    dataset_name=res.dataset.name,
                    prediction_horizon=res.prediction_horizon,
                    lookback_window=res.lookback_window,
                )
            )

        return leaderboard
