from .health import router as health_router
from .models import router as models_router
from .datasets import router as datasets_router
from .tasks import router as tasks_router
from .results import router as results_router
from .leaderboard import router as leaderboard_router
from .stats import router as stats_router
from .admin import admin_router
from .content import content_router
from .auth import router as auth_router
from .dataset_submissions import router as dataset_submissions_router
from .model_submissions import router as model_submissions_router
from .evaluations import router as evaluations_router

__all__ = [
    "evaluations_router",
    "health_router",
    "models_router",
    "datasets_router",
    "tasks_router",
    "results_router",
    "leaderboard_router",
    "stats_router",
    "admin_router",
    "content_router",
    "auth_router",
    "dataset_submissions_router",
    "model_submissions_router",
]

