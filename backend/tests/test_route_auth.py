"""
Guards the two things that were actually broken: a write endpoint shipping with
no authentication, and the task/metric mapping being hardcoded.

No database needed — this reads the route table.

    poetry run pytest tests/test_route_auth.py
"""
import inspect

from fastapi.routing import APIRoute

from app.auth import get_current_admin, get_current_superadmin, get_current_user
from app.main import app

WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}

AUTH_DEPS = {get_current_user, get_current_admin, get_current_superadmin}

# Endpoints that are unauthenticated on purpose.
PUBLIC_WRITES = {
    ("POST", "/auth/login"),
    ("POST", "/auth/register"),
    ("POST", "/admin/login"),
}


def _dependency_callables(route: APIRoute):
    """Every callable pulled in by this route's dependency tree."""
    seen = set()
    stack = list(route.dependant.dependencies)
    while stack:
        dep = stack.pop()
        if dep.call is not None:
            seen.add(dep.call)
        stack.extend(dep.dependencies)
    return seen


def test_every_write_endpoint_requires_authentication():
    unprotected = []
    for route in app.routes:
        if not isinstance(route, APIRoute):
            continue
        methods = route.methods & WRITE_METHODS
        if not methods:
            continue
        for method in methods:
            if (method, route.path) in PUBLIC_WRITES:
                continue
            if not (_dependency_callables(route) & AUTH_DEPS):
                unprotected.append(f"{method} {route.path}")
    assert not unprotected, f"write endpoints with no auth dependency: {unprotected}"


def test_task_metric_mapping_is_not_hardcoded():
    """The dict literals these replaced silently rejected any admin-created task."""
    from app.schemas import schemas

    assert not hasattr(schemas, "TASK_METRIC_MAPPING")
    assert not hasattr(schemas, "METRIC_CHOICES")

    from app.services import services

    source = inspect.getsource(services.RankingService.get_overall_leaderboard)
    assert "primary_metric_map()" in source, "overall leaderboard must read task_metrics"
    assert '"MSE"' not in source, "metric names must not be hardcoded in the ranking service"


def test_result_value_rejects_nan_and_infinity():
    import pytest
    from pydantic import ValidationError

    from app.schemas import ResultCreate

    base = dict(model_name="m", dataset_name="d", task_name="t", metric_name="MSE")
    assert ResultCreate(**base, value=0.5).value == 0.5
    for bad in (float("nan"), float("inf"), float("-inf")):
        with pytest.raises(ValidationError):
            ResultCreate(**base, value=bad)
