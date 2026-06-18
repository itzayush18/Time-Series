from typing import List
from fastapi import APIRouter, Depends
from app.schemas import TaskRead
from app.services import TaskService

router = APIRouter(prefix="/tasks", tags=["Tasks"])

def get_task_service() -> TaskService:
    return TaskService()

@router.get("", response_model=List[TaskRead])
async def list_tasks(service: TaskService = Depends(get_task_service)):
    """List all available machine learning tasks."""
    return await service.list_tasks()
