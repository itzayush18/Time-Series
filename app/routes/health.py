from fastapi import APIRouter

router = APIRouter(tags=["Health"])

@router.get("/health", response_model=dict)
async def health_check():
    """Health check endpoint to verify backend status."""
    return {"status": "healthy"}
