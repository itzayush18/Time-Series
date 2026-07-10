from typing import List
from fastapi import APIRouter, Depends
from app.schemas import TaskRead, TaskSummaryEntry
from app.services import TaskService

router = APIRouter(prefix="/tasks", tags=["Tasks"])

def get_task_service() -> TaskService:
    return TaskService()

@router.get("/summary", response_model=List[TaskSummaryEntry])
async def get_tasks_summary(
    service: TaskService = Depends(get_task_service)
):
    """Retrieve statistics (model count, dataset count) for each benchmark task."""
    return await service.get_tasks_summary()

@router.get("", response_model=List[TaskRead])
async def list_tasks(service: TaskService = Depends(get_task_service)):
    """List all available machine learning tasks."""
    return await service.list_tasks()
