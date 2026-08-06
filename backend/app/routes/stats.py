from fastapi import APIRouter
from app.models.models import Model, Dataset, Result

router = APIRouter(prefix="/stats", tags=["Stats"])

@router.get("")
async def get_dashboard_stats():
    """Return aggregate counts for models, datasets, and results directly from the database."""
    models_count, datasets_count, results_count = await _fetch_counts()
    return {
        "models_count": models_count,
        "datasets_count": datasets_count,
        "results_count": results_count,
    }

async def _fetch_counts():
    models_count = await Model.all().count()
    datasets_count = await Dataset.filter(is_published=True, approval_status="approved").count()
    results_count = await Result.all().count()
    return models_count, datasets_count, results_count
