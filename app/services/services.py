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
    TASK_METRIC_MAPPING,
    ModelDetailRead, DatasetDetailRead,
    TaskSummaryEntry, OverallLeaderboardEntry,
    ModelPerformanceEntry
)

class ModelService:
    def __init__(self, model_repo: ModelRepository = ModelRepository(), result_repo: ResultRepository = ResultRepository()) -> None:
        self.model_repo = model_repo
        self.result_repo = result_repo

    async def register_model(self, schema: ModelCreate) -> ModelRead:
        existing = await self.model_repo.get_by_name(schema.name)
        if existing:
            raise ValueError(f"Model with name '{schema.name}' already registered.")
        return await self.model_repo.create(schema)

    async def list_models(self) -> List[ModelRead]:
        return await self.model_repo.get_all()

    async def get_model_details(self, model_name: str) -> ModelDetailRead:
        model = await self.model_repo.get_by_name(model_name)
        if not model:
            raise ValueError(f"Model with name '{model_name}' does not exist.")

        results = await self.result_repo.get_all(model_id=model.id)
        supported_tasks = sorted(list({r.task.name for r in results}))

        # Compute benchmark scores with ranks
        benchmark_scores = []
        for r in results:
            all_metric_results = await self.result_repo.get_all(
                task_id=r.task.id,
                dataset_id=r.dataset.id,
                metric_id=r.metric.id
            )
            # Find unique model best result for ranking
            best_results = {}
            higher_is_better = r.metric.higher_is_better
            for res in all_metric_results:
                m_name = res.model.name
                if m_name not in best_results:
                    best_results[m_name] = res.value
                else:
                    if higher_is_better:
                        best_results[m_name] = max(best_results[m_name], res.value)
                    else:
                        best_results[m_name] = min(best_results[m_name], res.value)
            
            sorted_vals = sorted(best_results.values(), reverse=higher_is_better)
            rank = sorted_vals.index(r.value) + 1 if r.value in sorted_vals else 1

            benchmark_scores.append(
                ModelPerformanceEntry(
                    task_name=r.task.name,
                    dataset_name=r.dataset.name,
                    metric_name=r.metric.name,
                    value=r.value,
                    rank=rank
                )
            )

        # Dataset performance (grouped by dataset)
        ds_map = {}
        for r in results:
            ds_name = r.dataset.name
            if ds_name not in ds_map:
                ds_map[ds_name] = {"dataset": ds_name}
            ds_map[ds_name][r.metric.name] = r.value

        dataset_performance = list(ds_map.values())

        return ModelDetailRead(
            model=model,
            supported_tasks=supported_tasks,
            benchmark_scores=benchmark_scores,
            dataset_performance=dataset_performance
        )

class DatasetService:
    def __init__(self, dataset_repo: DatasetRepository = DatasetRepository(), result_repo: ResultRepository = ResultRepository()) -> None:
        self.dataset_repo = dataset_repo
        self.result_repo = result_repo

    async def register_dataset(self, schema: DatasetCreate) -> DatasetRead:
        existing = await self.dataset_repo.get_by_name(schema.name)
        if existing:
            raise ValueError(f"Dataset with name '{schema.name}' already registered.")
        return await self.dataset_repo.create(schema)

    async def list_datasets(self) -> List[DatasetRead]:
        return await self.dataset_repo.get_all()

    async def get_dataset_details(self, dataset_name: str) -> DatasetDetailRead:
        dataset = await self.dataset_repo.get_by_name(dataset_name)
        if not dataset:
            raise ValueError(f"Dataset with name '{dataset_name}' does not exist.")

        results = await self.result_repo.get_all(dataset_id=dataset.id)
        supported_models = sorted(list({r.model.name for r in results}))

        # Generate leaderboard for this dataset
        # We group results by model and average their primary metric value (or display multiple results)
        leaderboard = []
        for index, r in enumerate(results, start=1):
            leaderboard.append(
                LeaderboardEntry(
                    rank=index,
                    model_name=r.model.name,
                    score=r.value,
                    dataset_name=dataset.name,
                    prediction_horizon=r.prediction_horizon,
                    lookback_window=r.lookback_window
                )
            )

        return DatasetDetailRead(
            dataset=dataset,
            supported_models=supported_models,
            leaderboard=leaderboard
        )

class TaskService:
    def __init__(self, task_repo: TaskRepository = TaskRepository(), result_repo: ResultRepository = ResultRepository()) -> None:
        self.task_repo = task_repo
        self.result_repo = result_repo

    async def list_tasks(self) -> List[TaskRead]:
        return await self.task_repo.get_all()

    async def get_tasks_summary(self) -> List[TaskSummaryEntry]:
        tasks = await self.task_repo.get_all()
        summaries = []
        primary_metrics = {
            "long_term_forecasting": "MSE, MAE",
            "short_term_forecasting": "SMAPE, OWA, MSE",
            "imputation": "MSE, MAE",
            "classification": "Accuracy",
            "anomaly_detection": "F1, Precision, Recall"
        }
        for task in tasks:
            results = await self.result_repo.get_all(task_id=task.id)
            model_count = len({r.model.id for r in results})
            dataset_count = len({r.dataset.id for r in results})
            primary = primary_metrics.get(task.name, "MSE, MAE")
            summaries.append(
                TaskSummaryEntry(
                    task_name=task.name,
                    description=task.description or "",
                    model_count=model_count,
                    dataset_count=dataset_count,
                    primary_metric=primary
                )
            )
        return summaries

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

    async def list_results(
        self,
        model_name: Optional[str] = None,
        dataset_name: Optional[str] = None,
        task_name: Optional[str] = None,
        metric_name: Optional[str] = None
    ) -> List[ResultRead]:
        model_id = None
        if model_name:
            m = await self.model_repo.get_by_name(model_name)
            if m: model_id = m.id
        
        dataset_id = None
        if dataset_name:
            d = await self.dataset_repo.get_by_name(dataset_name)
            if d: dataset_id = d.id

        task_id = None
        if task_name:
            t = await self.task_repo.get_by_name(task_name)
            if t: task_id = t.id

        metric_id = None
        if metric_name:
            mt = await self.metric_repo.get_by_name(metric_name)
            if mt: metric_id = mt.id

        return await self.result_repo.get_all(
            model_id=model_id,
            dataset_id=dataset_id,
            task_id=task_id,
            metric_id=metric_id
        )

class RankingService:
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

    async def get_overall_leaderboard(self) -> List[OverallLeaderboardEntry]:
        models = await self.model_repo.get_all()
        results = await self.result_repo.get_all()

        model_scores = {}
        for m in models:
            model_scores[m.name] = {
                "long_term": None,
                "short_term": None,
                "imputation": None,
                "classification": None,
                "anomaly_detection": None
            }

        task_primary_metric = {
            "long_term_forecasting": "MSE",
            "short_term_forecasting": "SMAPE",
            "imputation": "MSE",
            "classification": "Accuracy",
            "anomaly_detection": "F1"
        }

        task_model_vals = {t: {} for t in task_primary_metric.keys()}

        for r in results:
            t_name = r.task.name
            if t_name in task_primary_metric and r.metric.name == task_primary_metric[t_name]:
                m_name = r.model.name
                if m_name not in task_model_vals[t_name]:
                    task_model_vals[t_name][m_name] = []
                task_model_vals[t_name][m_name].append(r.value)

        task_field_map = {
            "long_term_forecasting": "long_term",
            "short_term_forecasting": "short_term",
            "imputation": "imputation",
            "classification": "classification",
            "anomaly_detection": "anomaly_detection"
        }

        for t_name, m_vals in task_model_vals.items():
            field = task_field_map[t_name]
            for m_name, vals in m_vals.items():
                if vals:
                    avg_val = sum(vals) / len(vals)
                    model_scores[m_name][field] = round(avg_val, 4)

        overall_entries = []
        for m_name, scores in model_scores.items():
            valid_task_scores = []
            
            if scores["long_term"] is not None:
                valid_task_scores.append(max(0.0, 1.0 - scores["long_term"]) * 100)
            
            if scores["short_term"] is not None:
                valid_task_scores.append(max(0.0, 1.0 - scores["short_term"]) * 100)
                
            if scores["imputation"] is not None:
                valid_task_scores.append(max(0.0, 1.0 - scores["imputation"]) * 100)
                
            if scores["classification"] is not None:
                valid_task_scores.append(scores["classification"] * 100)
                
            if scores["anomaly_detection"] is not None:
                valid_task_scores.append(scores["anomaly_detection"] * 100)

            overall_score = sum(valid_task_scores) / len(valid_task_scores) if valid_task_scores else 0.0

            overall_entries.append(
                OverallLeaderboardEntry(
                    rank=1,
                    model_name=m_name,
                    long_term=scores["long_term"],
                    short_term=scores["short_term"],
                    imputation=scores["imputation"],
                    classification=scores["classification"],
                    anomaly_detection=scores["anomaly_detection"],
                    overall_score=round(overall_score, 2)
                )
            )

        overall_entries.sort(key=lambda x: x.overall_score, reverse=True)
        for i, entry in enumerate(overall_entries, start=1):
            entry.rank = i

        return overall_entries
