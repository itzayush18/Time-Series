from typing import List
from fastapi import APIRouter, Depends, HTTPException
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

@router.get("/{name}", response_model=TaskRead)
async def get_task_by_name(name: str):
    """Fetch a single task by name (includes content field)."""
    from app.models.models import Task
    task = await Task.get_or_none(name=name)
    if not task:
        raise HTTPException(status_code=404, detail=f"Task '{name}' not found")
    return TaskRead.model_validate(task)
