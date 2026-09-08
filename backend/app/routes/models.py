from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from app.auth import get_current_admin
from app.schemas import ModelCreate, ModelRead, ModelDetailRead
from app.services import ModelService

router = APIRouter(prefix="/models", tags=["Models"])

def get_model_service() -> ModelService:
    return ModelService()

@router.post("", response_model=ModelRead, status_code=status.HTTP_201_CREATED)
async def register_model(
    model_in: ModelCreate,
    service: ModelService = Depends(get_model_service),
    _admin=Depends(get_current_admin),
):
    """Register a new machine learning model. Admin only — users go through
    POST /models/submit, which requires review."""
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

@router.get("/{name}/details", response_model=ModelDetailRead)
async def get_model_details(
    name: str,
    service: ModelService = Depends(get_model_service)
):
    """Retrieve detailed metadata, supported tasks, and benchmark scores for a model."""
    try:
        return await service.get_model_details(name)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e)
        )
