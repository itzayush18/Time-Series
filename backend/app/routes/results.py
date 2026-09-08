from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.auth import get_current_admin
from app.schemas import ResultCreate, ResultRead
from app.services import ResultService

router = APIRouter(prefix="/results", tags=["Results"])

def get_result_service() -> ResultService:
    return ResultService()

@router.post("", response_model=ResultRead, status_code=status.HTTP_201_CREATED)
async def submit_result(
    result_in: ResultCreate,
    service: ResultService = Depends(get_result_service),
    _admin=Depends(get_current_admin),
):
    """Submit a new benchmark result for a model, dataset, task, and metric. Admin only."""
    try:
        return await service.submit_result(result_in)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )

@router.get("", response_model=List[ResultRead])
async def list_results(
    model: Optional[str] = Query(None, description="Filter by model name"),
    dataset: Optional[str] = Query(None, description="Filter by dataset name"),
    task: Optional[str] = Query(None, description="Filter by task name"),
    metric: Optional[str] = Query(None, description="Filter by metric name"),
    service: ResultService = Depends(get_result_service)
):
    """Retrieve raw benchmark results with optional filters."""
    return await service.list_results(
        model_name=model,
        dataset_name=dataset,
        task_name=task,
        metric_name=metric
    )
