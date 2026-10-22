import os
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import FileResponse
from tortoise.transactions import in_transaction

from app.auth import get_current_admin
from app.models.models import EvaluationJob, ModelSubmissionAuditLog
from app.schemas.evaluations import EvaluationCreate, EvaluationLease, EvaluationReport, EvaluationReview
from app.services import evaluations as service
from app.services.file_service import resolve_stored_path
from tortoise.exceptions import OperationalError

router = APIRouter(tags=["Evaluations"])


def worker_auth(authorization: str = Header(default="")):
    expected = os.getenv("EVALUATION_WORKER_TOKEN", "")
    if len(expected) < 32:
        raise HTTPException(503, "Configure EVALUATION_WORKER_TOKEN with at least 32 characters")
    if not secrets.compare_digest(authorization, "Bearer " + expected):
        raise HTTPException(401, "Invalid worker credential")


@router.get("/admin/evaluations/recipes", dependencies=[Depends(get_current_admin)])
async def list_recipes():
    return [{"id": r["id"], "task": service.TASKS[r["experiment"]["task_tsl"]],
             "dataset": r["experiment"]["dataset"], "config": r["experiment"]["config"]} for r in service.recipes()]


@router.post("/admin/evaluations")
async def create_job(payload: EvaluationCreate, admin=Depends(get_current_admin)):
    return await service.enqueue(payload, admin)


@router.get("/admin/evaluations", dependencies=[Depends(get_current_admin)])
async def list_jobs(submission_uuid: UUID):
    jobs = await EvaluationJob.filter(submission__uuid=submission_uuid).order_by("-created_at").limit(100)
    return [service.view(j) for j in jobs]


@router.get("/admin/evaluations/{job_id}", dependencies=[Depends(get_current_admin)])
async def job_details(job_id: UUID):
    job = await EvaluationJob.get_or_none(uuid=job_id)
    if not job:
        raise HTTPException(404, "Evaluation not found")
    return {**service.view(job), "specification": job.specification, "result": job.result_payload}


@router.post("/admin/evaluations/{job_id}/review")
async def review_job(job_id: UUID, payload: EvaluationReview, admin=Depends(get_current_admin)):
    return await service.review(job_id, payload, admin)


@router.post("/admin/evaluations/{job_id}/cancel")
async def cancel_job(job_id: UUID, admin=Depends(get_current_admin)):
    async with in_transaction():
        job = await EvaluationJob.filter(uuid=job_id).select_for_update().first()
        if not job:
            raise HTTPException(404, "Evaluation not found")
        if job.status not in {"queued", "running", "cancelled"}:
            raise HTTPException(409, "Completed evaluations cannot be cancelled")
        if job.status != "cancelled":
            job.status = "cancelled"
            await job.save()
            await ModelSubmissionAuditLog.create(model_submission_id=job.submission_id, performed_by=admin,
                                                 action="evaluation_cancelled", notes=f"Evaluation {job.uuid} cancelled")
        return service.view(job)


@router.post("/worker/evaluations/claim", dependencies=[Depends(worker_auth)])
async def claim_job():
    return await service.claim()


@router.get("/worker/evaluations/preflight", dependencies=[Depends(worker_auth)])
async def worker_preflight():
    try:
        await EvaluationJob.all().limit(1).values("uuid", "result_payload", "reviewed_by_id", "reviewed_at", "review_notes")
    except OperationalError:
        raise HTTPException(503, "Deploy the evaluation queue and result-review schema before starting workers")
    return {"recipe_digest": service.digest(service.recipes()), "lease_seconds": 300,
            "publication": "admin_review_required"}


@router.post("/worker/evaluations/{job_id}/heartbeat", dependencies=[Depends(worker_auth)])
async def heartbeat(job_id: UUID, payload: EvaluationLease):
    async with in_transaction():
        job = await service.leased_job(job_id, payload.lease_token)
        await service.current_submission(job.specification)
        job.lease_expires_at = datetime.now(timezone.utc) + timedelta(minutes=5)
        await job.save()
        return service.view(job)


@router.get("/worker/evaluations/{job_id}/model", dependencies=[Depends(worker_auth)])
async def download_model(job_id: UUID, x_evaluation_lease: str = Header()):
    async with in_transaction():
        job = await service.leased_job(job_id, x_evaluation_lease)
        submission = await service.current_submission(job.specification)
        path = resolve_stored_path(submission.file)
        if not path.is_file():
            raise HTTPException(409, "Uploaded model is missing")
        return FileResponse(path, media_type="text/plain", filename="submission.py")


@router.post("/worker/evaluations/{job_id}/complete", dependencies=[Depends(worker_auth)])
async def complete_job(job_id: UUID, payload: EvaluationReport):
    return await service.finish(job_id, payload)
