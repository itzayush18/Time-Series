from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from app.schemas import DatasetCreate, DatasetRead, DatasetDetailRead
from app.services import DatasetService

router = APIRouter(prefix="/datasets", tags=["Datasets"])

def get_dataset_service() -> DatasetService:
    return DatasetService()

@router.post("", response_model=DatasetRead, status_code=status.HTTP_201_CREATED)
async def register_dataset(
    dataset_in: DatasetCreate,
    service: DatasetService = Depends(get_dataset_service)
):
    """Register a new dataset in the system."""
    try:
        return await service.register_dataset(dataset_in)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )

@router.get("", response_model=List[DatasetRead])
async def list_datasets(service: DatasetService = Depends(get_dataset_service)):
    """List all registered datasets."""
    return await service.list_datasets()

@router.get("/{name}/details", response_model=DatasetDetailRead)
async def get_dataset_details(
    name: str,
    service: DatasetService = Depends(get_dataset_service)
):
    """Retrieve detailed metadata and localized leaderboard for a dataset."""
    try:
        return await service.get_dataset_details(name)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(e)
        )
