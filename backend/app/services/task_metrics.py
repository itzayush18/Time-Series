"""
Task <-> metric configuration, read from the database.

Everything here used to be a dict literal in schemas.py / services.py, which
meant a task or metric an admin created through the panel could never receive a
result. Now it is data in `task_metrics`.

A task with no `task_metrics` rows is treated as unconfigured and accepts any
metric, so adding a task never dead-ends. Configure it to narrow that down.
"""
from typing import Optional

from app.models.models import Metric, Task, TaskMetric

async def metrics_for_task(task_id: int) -> list[TaskMetric]:
    return await TaskMetric.filter(task_id=task_id).prefetch_related("metric").order_by("sort_order", "id")


async def allowed_metric_names(task_id: int) -> Optional[set[str]]:
    """Metric names this task accepts, or None when unconfigured (= accept all)."""
    rows = await metrics_for_task(task_id)
    return {r.metric.name for r in rows} or None


async def primary_metric_name(task_id: int) -> Optional[str]:
    """The metric the leaderboard ranks this task on. Falls back to the first
    configured metric, then to None when the task has no configuration at all."""
    rows = await metrics_for_task(task_id)
    for row in rows:
        if row.is_primary:
            return row.metric.name
    return rows[0].metric.name if rows else None


async def primary_metric_map() -> dict[str, str]:
    """task name -> primary metric name, for every configured task. Falls back to
    the first metric in sort order when no row is flagged primary."""
    rows = await TaskMetric.all().prefetch_related("task", "metric").order_by("sort_order", "id")
    out: dict[str, str] = {}
    for row in rows:
        if row.is_primary:
            out[row.task.name] = row.metric.name
        else:
            out.setdefault(row.task.name, row.metric.name)
    return out


async def metric_names_map() -> dict[str, list[str]]:
    """task name -> its metric names in display order."""
    rows = await TaskMetric.all().prefetch_related("task", "metric").order_by("sort_order", "id")
    out: dict[str, list[str]] = {}
    for row in rows:
        out.setdefault(row.task.name, []).append(row.metric.name)
    return out


async def task_configs() -> list[dict]:
    """Every task with its configured metrics, for the public /tasks/config
    endpoint. A task with no configuration reports an empty metric list rather
    than being hidden, so the frontend can still render it."""
    tasks = await Task.all().order_by("id")
    rows = await TaskMetric.all().prefetch_related("metric").order_by("sort_order", "id")
    by_task: dict[int, list[TaskMetric]] = {}
    for row in rows:
        by_task.setdefault(row.task_id, []).append(row)

    configs = []
    for task in tasks:
        metrics = by_task.get(task.id, [])
        primary = next((m.metric.name for m in metrics if m.is_primary), None)
        if primary is None and metrics:
            primary = metrics[0].metric.name
        configs.append({
            "id": task.id,
            "name": task.name,
            "description": task.description,
            "metrics": [
                {
                    "name": m.metric.name,
                    "higher_is_better": m.metric.higher_is_better,
                    "is_primary": m.is_primary,
                }
                for m in metrics
            ],
            "primary_metric": primary,
        })
    return configs


async def set_task_metrics(task: Task, entries: list[tuple[str, bool]]) -> list[TaskMetric]:
    """Replace a task's metric configuration. Unknown metric names raise."""
    await TaskMetric.filter(task=task).delete()
    created = []
    for order, (metric_name, is_primary) in enumerate(entries):
        metric = await Metric.get_or_none(name=metric_name)
        if not metric:
            raise ValueError(f"Metric '{metric_name}' does not exist.")
        created.append(await TaskMetric.create(
            task=task, metric=metric, is_primary=is_primary, sort_order=order
        ))
    return created
