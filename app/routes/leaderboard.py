from typing import List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.schemas import LeaderboardEntry, OverallLeaderboardEntry
from app.services import RankingService

router = APIRouter(prefix="/leaderboard", tags=["Leaderboard"])

def get_ranking_service() -> RankingService:
    return RankingService()

@router.get("/overall", response_model=List[OverallLeaderboardEntry])
async def get_overall_leaderboard(
    service: RankingService = Depends(get_ranking_service),
):
    """Retrieve the overall model leaderboard ranking models across all tasks."""
    try:
        return await service.get_overall_leaderboard()
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )

@router.get("", response_model=List[LeaderboardEntry])
async def get_leaderboard(
    task: str = Query(..., description="Name of the task to filter by"),
    dataset: str = Query(..., description="Name of the dataset to filter by"),
    metric: str = Query(..., description="Name of the metric to filter by"),
    service: RankingService = Depends(get_ranking_service),
):
    """Retrieve the model leaderboard ranked by score for a specific task, dataset, and metric."""
    try:
        return await service.get_leaderboard(
            task_name=task,
            dataset_name=dataset,
            metric_name=metric,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
