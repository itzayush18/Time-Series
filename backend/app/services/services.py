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
    ModelDetailRead, DatasetDetailRead,
    TaskSummaryEntry, OverallLeaderboardEntry,
    ModelPerformanceEntry
)
from app.services.task_metrics import (
    allowed_metric_names,
    metric_names_map,
    primary_metric_map,
)

class ModelService:
    async def register_model(self, schema: ModelCreate) -> ModelRead:
        existing = await ModelRepository.get_by_name(schema.name)
        if existing:
            raise ValueError(f"Model with name '{schema.name}' already registered.")
        return await ModelRepository.create(schema)

    async def list_models(self) -> List[ModelRead]:
        return await ModelRepository.get_all()

    async def get_model_details(self, model_name: str) -> ModelDetailRead:
        model = await ModelRepository.get_by_name(model_name)
        if not model:
            raise ValueError(f"Model with name '{model_name}' does not exist.")

        results = await ResultRepository.get_all(model_id=model.id)
        supported_tasks = sorted(list({r.task.name for r in results}))

        # One query for every result, then rank in memory. This used to issue a
        # get_all() per row of this model's results, so a model with 200 results
        # meant 200 full-table reads.
        all_results = await ResultRepository.get_all()
        # (task, dataset, metric) -> model -> its best value for that triple
        best_by_key: Dict[tuple, Dict[str, float]] = {}
        for res in all_results:
            key = (res.task.id, res.dataset.id, res.metric.id)
            per_model = best_by_key.setdefault(key, {})
            current = per_model.get(res.model.name)
            if current is None:
                per_model[res.model.name] = res.value
            elif res.metric.higher_is_better:
                per_model[res.model.name] = max(current, res.value)
            else:
                per_model[res.model.name] = min(current, res.value)

        benchmark_scores = []
        for r in results:
            best = best_by_key.get((r.task.id, r.dataset.id, r.metric.id), {})
            sorted_vals = sorted(best.values(), reverse=r.metric.higher_is_better)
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

        return ModelDetailRead(
            model=model,
            supported_tasks=supported_tasks,
            benchmark_scores=benchmark_scores
        )

class DatasetService:
    async def register_dataset(self, schema: DatasetCreate) -> DatasetRead:
        existing = await DatasetRepository.get_by_name(schema.name)
        if existing:
            raise ValueError(f"Dataset with name '{schema.name}' already registered.")
        return await DatasetRepository.create(schema)

    async def list_datasets(self) -> List[DatasetRead]:
        return await DatasetRepository.get_all()

    async def get_dataset_details(self, dataset_name: str) -> DatasetDetailRead:
        dataset = await DatasetRepository.get_by_name(dataset_name)
        if not dataset:
            raise ValueError(f"Dataset with name '{dataset_name}' does not exist.")

        results = await ResultRepository.get_all(dataset_id=dataset.id)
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
    async def list_tasks(self) -> List[TaskRead]:
        return await TaskRepository.get_all()

    async def get_tasks_summary(self) -> List[TaskSummaryEntry]:
        tasks = await TaskRepository.get_all()
        # task -> metric names, from task_metrics rather than a dict literal, so a
        # task an admin adds reports its own metrics instead of a hardcoded guess.
        metrics_by_task = await metric_names_map()
        # One results read for every task instead of one per task.
        results = await ResultRepository.get_all()
        by_task: Dict[int, List] = {}
        for r in results:
            by_task.setdefault(r.task.id, []).append(r)

        summaries = []
        for task in tasks:
            task_results = by_task.get(task.id, [])
            configured = metrics_by_task.get(task.name)
            if not configured:
                # Unconfigured task: report whatever metrics results actually use.
                configured = sorted({r.metric.name for r in task_results})
            summaries.append(
                TaskSummaryEntry(
                    task_name=task.name,
                    description=task.description or "",
                    model_count=len({r.model.id for r in task_results}),
                    dataset_count=len({r.dataset.id for r in task_results}),
                    metrics=configured,
                )
            )
        return summaries

class ResultService:
    async def submit_result(self, schema: ResultCreate) -> ResultRead:
        model = await ModelRepository.get_by_name(schema.model_name)
        if not model:
            raise ValueError(f"Model with name '{schema.model_name}' does not exist.")

        dataset = await DatasetRepository.get_by_name(schema.dataset_name)
        if not dataset:
            raise ValueError(f"Dataset with name '{schema.dataset_name}' does not exist.")

        task = await TaskRepository.get_by_name(schema.task_name)
        if not task:
            raise ValueError(f"Task with name '{schema.task_name}' does not exist.")

        metric = await MetricRepository.get_by_name(schema.metric_name)
        if not metric:
            raise ValueError(f"Metric with name '{schema.metric_name}' does not exist.")

        allowed_metrics = await allowed_metric_names(task.id)
        if allowed_metrics is not None and schema.metric_name not in allowed_metrics:
            raise ValueError(
                f"Metric '{schema.metric_name}' is not allowed for task '{schema.task_name}'. "
                f"Allowed: {', '.join(sorted(allowed_metrics))}."
            )

        return await ResultRepository.create(
            model_id=model.id,
            dataset_id=dataset.id,
            task_id=task.id,
            metric_id=metric.id,
            value=schema.value,
            prediction_horizon=schema.prediction_horizon,
            lookback_window=schema.lookback_window,
            mask_rate=schema.mask_rate,
            run_id=schema.run_id,
            provenance=schema.provenance,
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
            m = await ModelRepository.get_by_name(model_name)
            if m: model_id = m.id
        
        dataset_id = None
        if dataset_name:
            d = await DatasetRepository.get_by_name(dataset_name)
            if d: dataset_id = d.id

        task_id = None
        if task_name:
            t = await TaskRepository.get_by_name(task_name)
            if t: task_id = t.id

        metric_id = None
        if metric_name:
            mt = await MetricRepository.get_by_name(metric_name)
            if mt: metric_id = mt.id

        return await ResultRepository.get_all(
            model_id=model_id,
            dataset_id=dataset_id,
            task_id=task_id,
            metric_id=metric_id
        )

class RankingService:
    async def get_leaderboard(
        self,
        task_name: str,
        dataset_name: str,
        metric_name: str,
    ) -> List[LeaderboardEntry]:
        task = await TaskRepository.get_by_name(task_name)
        if not task:
            raise ValueError(f"Task with name '{task_name}' does not exist.")

        dataset = await DatasetRepository.get_by_name(dataset_name)
        if not dataset:
            raise ValueError(f"Dataset with name '{dataset_name}' does not exist.")

        metric = await MetricRepository.get_by_name(metric_name)
        if not metric:
            raise ValueError(f"Metric with name '{metric_name}' does not exist.")

        allowed_metrics = await allowed_metric_names(task.id)
        if allowed_metrics is not None and metric_name not in allowed_metrics:
            raise ValueError(
                f"Metric '{metric_name}' is not allowed for task '{task_name}'. "
                f"Allowed: {', '.join(sorted(allowed_metrics))}."
            )

        results = await ResultRepository.get_all_filtered(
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
        models = await ModelRepository.get_all()
        results = await ResultRepository.get_all()
        tasks = await TaskRepository.get_all()

        # Which metric ranks each task comes from task_metrics. A task with no
        # configuration is skipped for scoring rather than silently scored on an
        # arbitrary metric — its results still count towards supported_tasks.
        primary_metric = await primary_metric_map()
        # Display order of every metric a task accepts, also from task_metrics.
        metric_order = await metric_names_map()
        # Direction per metric, so a new metric ranks correctly without code changes.
        higher_is_better = {r.metric.name: r.metric.higher_is_better for r in results}
        task_order = [t.name for t in tasks]

        supported: Dict[str, set] = {m.name: set() for m in models}
        # task -> model -> metric -> raw values, averaged per metric below.
        task_vals: Dict[str, Dict[str, Dict[str, list]]] = {t.name: {} for t in tasks}

        for r in results:
            t_name, m_name = r.task.name, r.model.name
            if m_name in supported:
                supported[m_name].add(t_name)
            if t_name in task_vals:
                task_vals[t_name].setdefault(m_name, {}).setdefault(r.metric.name, []).append(r.value)

        overall_entries = []
        for m in models:
            m_name = m.name
            scores: Dict[str, Optional[float]] = {}
            metric_scores: Dict[str, Dict[str, float]] = {}
            normalised: List[float] = []
            for t_name in task_order:
                by_metric = task_vals.get(t_name, {}).get(m_name)
                if not by_metric:
                    continue
                # Configured metrics first, in their configured order; anything
                # else with a result still reaches the client rather than vanishing.
                names = [n for n in metric_order.get(t_name, []) if n in by_metric]
                names += [n for n in by_metric if n not in names]
                metric_scores[t_name] = {
                    n: round(sum(by_metric[n]) / len(by_metric[n]), 4) for n in names
                }

                primary = primary_metric.get(t_name)
                if primary not in metric_scores[t_name]:
                    continue
                avg = metric_scores[t_name][primary]
                scores[t_name] = avg
                if higher_is_better.get(primary):
                    normalised.append(avg * 100)
                else:
                    # ponytail: keeps the original 1-error scale so published
                    # rankings do not shift; every error >= 1 still floors at 0.
                    # Swap for a min-max normalisation across models if that bites.
                    normalised.append(max(0.0, 1.0 - avg) * 100)

            overall_score = sum(normalised) / len(normalised) if normalised else 0.0
            overall_entries.append(OverallLeaderboardEntry(
                rank=1,
                model_name=m_name,
                scores=scores,
                metric_scores=metric_scores,
                supported_tasks=[t for t in task_order if t in supported.get(m_name, set())],
                overall_score=round(overall_score, 2),
            ))

        overall_entries.sort(key=lambda x: (x.overall_score, len(x.supported_tasks)), reverse=True)
        for i, entry in enumerate(overall_entries, start=1):
            entry.rank = i

        return overall_entries
