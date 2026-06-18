from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from app.schemas import ModelCreate, ModelRead
from app.services import ModelService

router = APIRouter(prefix="/models", tags=["Models"])
 
def get_model_service() -> ModelService:
    return ModelService()

@router.post("", response_model=ModelRead, status_code=status.HTTP_201_CREATED)
async def register_model(
    model_in: ModelCreate,
    service: ModelService = Depends(get_model_service)
):
    """Register a new machine learning model."""
    try:
        return await service.register_model(model_in)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )

@router.get("", response_model=List[ModelRead])
async def list_models(service: ModelService = Depends(get_model_service)):
    """List all registered models."""
    return await service.list_models()
