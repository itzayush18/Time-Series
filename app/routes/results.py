from fastapi import APIRouter, Depends, HTTPException, status
from app.schemas import ResultCreate, ResultRead
from app.services import ResultService

router = APIRouter(prefix="/results", tags=["Results"])

def get_result_service() -> ResultService:
    return ResultService()

@router.post("", response_model=ResultRead, status_code=status.HTTP_201_CREATED)
async def submit_result(
    result_in: ResultCreate,
    service: ResultService = Depends(get_result_service)
):
    """Submit a new benchmark result for a model, dataset, task, and metric."""
    try:
        return await service.submit_result(result_in)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
