import uuid
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status, Query
from tortoise.transactions import in_transaction

from app.auth import get_current_user, get_current_admin
from app.models.models import Model, ModelSubmission, ModelSubmissionAuditLog, StoredFile, User
from app.schemas.schemas import (
    StoredFileRead,
    ModelSubmissionCreate,
    ModelSubmissionUpdate,
    ModelDeletionRequestPayload,
    ModelSubmissionRead,
    ModelSubmissionReviewPayload,
    ModelAuditLogRead,
)
from app.services.file_service import save_uploaded_file, promote_file_to_published, mark_file_for_cleanup, check_submission_file
from app.services.upload_checks import check_submission_metadata

router = APIRouter(tags=["Model Submissions"])


async def build_model_submission_read(submission: ModelSubmission) -> ModelSubmissionRead:
    """Helper to convert ModelSubmission ORM model to ModelSubmissionRead schema with preloaded relations."""
    await submission.fetch_related("file", "submitted_by", "reviewed_by")

    file_data = None
    if submission.file:
        file_data = StoredFileRead(
            uuid=str(submission.file.uuid),
            original_filename=submission.file.original_filename,
            storage_path=submission.file.storage_path,
            mime_type=submission.file.mime_type,
            file_size_bytes=submission.file.file_size_bytes,
            checksum_sha256=submission.file.checksum_sha256,
            status=submission.file.status,
            created_at=submission.file.created_at,
        )

    return ModelSubmissionRead(
        id=submission.id,
        uuid=str(submission.uuid),
        name=submission.name,
        description=submission.description,
        paper_url=submission.paper_url,
        github_url=submission.github_url,
        paper_title=submission.paper_title,
        authors=submission.authors,
        publication_year=submission.publication_year,
        tags=submission.tags,
        supported_tasks=submission.supported_tasks,
        content=submission.content,
        approval_status=submission.approval_status,
        is_published=submission.is_published,
        file_uuid=str(submission.file.uuid) if submission.file else None,
        file=file_data,
        submitted_by_username=submission.submitted_by.username if submission.submitted_by else None,
        reviewed_by_username=submission.reviewed_by.username if submission.reviewed_by else None,
        reviewed_at=submission.reviewed_at,
        admin_notes=submission.admin_notes,
        created_at=submission.created_at,
    )


# ─────────────────── User Routes ───────────────────

@router.post("/models/upload-file", response_model=StoredFileRead, status_code=status.HTTP_201_CREATED)
async def upload_model_file(
    file: UploadFile = File(...),
    supported_tasks: Optional[List[str]] = Query(None),
    current_user: User = Depends(get_current_user)
):
    """Streams model file upload, generates SHA-256 checksum, and stores temporary file entry under uploads/models/."""
    stored_file = await save_uploaded_file(file, file_type="model", tasks=supported_tasks or [])
    return StoredFileRead(
        uuid=str(stored_file.uuid),
        original_filename=stored_file.original_filename,
        storage_path=stored_file.storage_path,
        mime_type=stored_file.mime_type,
        file_size_bytes=stored_file.file_size_bytes,
        checksum_sha256=stored_file.checksum_sha256,
        status=stored_file.status,
        created_at=stored_file.created_at,
        upload_checks=stored_file.upload_checks,
    )


@router.post("/models/submit", response_model=ModelSubmissionRead, status_code=status.HTTP_201_CREATED)
async def submit_model_proposal(
    payload: ModelSubmissionCreate,
    current_user: User = Depends(get_current_user)
):
    """User submits a model proposal. Created with pending approval status."""
    await check_submission_metadata(payload, "model")
    file_obj = None
    if payload.file_uuid:
        file_obj = await StoredFile.get_or_none(uuid=payload.file_uuid)
        if not file_obj:
            raise HTTPException(status_code=404, detail="Uploaded file not found")
        # See the same guard in dataset_submissions: a non-temp file already belongs
        # to another submission, and attaching it here would let this submission's
        # rejection or deletion move or bin someone else's file.
        if file_obj.status != "temp":
            raise HTTPException(status_code=400, detail="That file is already attached to a submission")

    if file_obj:
        await check_submission_file(file_obj, "model", payload.supported_tasks or [])

    async with in_transaction():
        submission = await ModelSubmission.create(
            uuid=uuid.uuid4(),
            name=payload.name.strip(),
            description=payload.description,
            paper_url=payload.paper_url,
            github_url=payload.github_url,
            paper_title=payload.paper_title,
            authors=payload.authors,
            publication_year=payload.publication_year,
            tags=payload.tags,
            supported_tasks=payload.supported_tasks,
            content=payload.content,
            file=file_obj,
            approval_status="pending",
            is_published=False,
            submitted_by=current_user,
        )

        await ModelSubmissionAuditLog.create(
            model_submission=submission,
            action="submitted",
            performed_by=current_user,
            notes="Model proposal submitted by user",
        )

    return await build_model_submission_read(submission)


@router.put("/models/submissions/{uuid_str}", response_model=ModelSubmissionRead)
async def update_model_proposal(
    uuid_str: str,
    payload: ModelSubmissionUpdate,
    current_user: User = Depends(get_current_user)
):
    """User edits their model proposal (even if approved or rejected). Resets status to pending for admin re-review."""
    await check_submission_metadata(payload, "model")
    submission = await ModelSubmission.get_or_none(uuid=uuid_str).prefetch_related("submitted_by", "file")
    if not submission:
        raise HTTPException(status_code=404, detail="Model proposal not found")

    is_owner = submission.submitted_by and submission.submitted_by.id == current_user.id
    is_admin = current_user.role in ["admin", "superadmin"]
    if not (is_owner or is_admin):
        raise HTTPException(status_code=403, detail="You do not have permission to edit this submission")

    file_obj = submission.file
    if payload.file_uuid:
        if not submission.file or str(submission.file.uuid) != payload.file_uuid:
            new_file = await StoredFile.get_or_none(uuid=payload.file_uuid)
            if not new_file:
                raise HTTPException(status_code=404, detail="Uploaded file not found")
            if new_file.status != "temp":
                raise HTTPException(status_code=400, detail="That file is already attached to a submission")
            file_obj = new_file

    if file_obj:
        await check_submission_file(file_obj, "model", payload.supported_tasks or [])

    async with in_transaction():
        if submission.file and file_obj and submission.file_id != file_obj.uuid and submission.file.status == "temp":
            await mark_file_for_cleanup(submission.file)
        submission.name = payload.name.strip()
        submission.description = payload.description
        submission.paper_url = payload.paper_url
        submission.github_url = payload.github_url
        submission.paper_title = payload.paper_title
        submission.authors = payload.authors
        submission.publication_year = payload.publication_year
        submission.tags = payload.tags
        submission.supported_tasks = payload.supported_tasks
        submission.content = payload.content
        submission.file = file_obj
        submission.approval_status = "pending"
        submission.is_published = False
        await submission.save()

        await ModelSubmissionAuditLog.create(
            model_submission=submission,
            action="updated",
            performed_by=current_user,
            notes="Model updated by user and resubmitted for admin review",
        )

    return await build_model_submission_read(submission)


@router.post("/models/submissions/{uuid_str}/request-deletion", response_model=ModelSubmissionRead)
async def request_model_deletion(
    uuid_str: str,
    payload: Optional[ModelDeletionRequestPayload] = None,
    current_user: User = Depends(get_current_user)
):
    """User raises a deletion request for their model submission."""
    submission = await ModelSubmission.get_or_none(uuid=uuid_str).prefetch_related("submitted_by", "file")
    if not submission:
        raise HTTPException(status_code=404, detail="Model proposal not found")

    is_owner = submission.submitted_by and submission.submitted_by.id == current_user.id
    is_admin = current_user.role in ["admin", "superadmin"]
    if not (is_owner or is_admin):
        raise HTTPException(status_code=403, detail="You do not have permission to request deletion of this model")

    reason_note = (payload.reason.strip() if payload and payload.reason else "") or "Deletion requested by user"

    async with in_transaction():
        submission.approval_status = "deletion_requested"
        await submission.save()

        await ModelSubmissionAuditLog.create(
            model_submission=submission,
            action="deletion_requested",
            performed_by=current_user,
            notes=reason_note,
        )

    return await build_model_submission_read(submission)


@router.post("/models/submissions/{uuid_str}/cancel-deletion", response_model=ModelSubmissionRead)
async def cancel_model_deletion(
    uuid_str: str,
    current_user: User = Depends(get_current_user)
):
    """User cancels their model deletion request."""
    submission = await ModelSubmission.get_or_none(uuid=uuid_str).prefetch_related("submitted_by", "file")
    if not submission:
        raise HTTPException(status_code=404, detail="Model proposal not found")

    is_owner = submission.submitted_by and submission.submitted_by.id == current_user.id
    is_admin = current_user.role in ["admin", "superadmin"]
    if not (is_owner or is_admin):
        raise HTTPException(status_code=403, detail="You do not have permission to cancel deletion of this model")

    if submission.approval_status != "deletion_requested":
        raise HTTPException(status_code=400, detail="Model is not in deletion_requested status")

    async with in_transaction():
        # Restore status: if model is already registered in models table, restore approved
        existing_model = await Model.filter(name__iexact=submission.name).first()
        submission.approval_status = "approved" if existing_model else "pending"
        submission.is_published = bool(existing_model)
        await submission.save()

        await ModelSubmissionAuditLog.create(
            model_submission=submission,
            action="deletion_cancelled",
            performed_by=current_user,
            notes="User cancelled deletion request",
        )

    return await build_model_submission_read(submission)


@router.get("/models/my-submissions", response_model=List[ModelSubmissionRead])
async def get_my_model_submissions(current_user: User = Depends(get_current_user)):
    """Returns list of model proposals submitted by the logged-in user."""
    submissions = await ModelSubmission.filter(submitted_by=current_user).order_by("-created_at")
    return [await build_model_submission_read(s) for s in submissions]


# ─────────────────── Admin Routes ───────────────────

@router.get("/admin/models/submissions", response_model=List[ModelSubmissionRead])
async def list_model_submissions(
    status_filter: Optional[str] = Query(None, alias="status"),
    current_admin: User = Depends(get_current_admin)
):
    """Admin endpoint to list model proposals, optionally filtered by status."""
    query = ModelSubmission.all().order_by("-created_at")
    if status_filter:
        query = query.filter(approval_status=status_filter)

    submissions = await query
    return [await build_model_submission_read(s) for s in submissions]


@router.post("/admin/models/submissions/{uuid_str}/review", response_model=ModelSubmissionRead)
async def review_model_submission(
    uuid_str: str,
    payload: ModelSubmissionReviewPayload,
    current_admin: User = Depends(get_current_admin)
):
    """Atomic, idempotent endpoint for admins to approve or reject a model proposal or deletion request."""
    submission = await ModelSubmission.get_or_none(uuid=uuid_str).prefetch_related("file")
    if not submission:
        raise HTTPException(status_code=404, detail="Model proposal not found")

    async with in_transaction():
        if payload.status == "approved":
            submission.approval_status = "approved"
            submission.is_published = True
            submission.reviewed_by = current_admin
            submission.reviewed_at = datetime.now(timezone.utc)
            submission.admin_notes = payload.admin_notes
            if payload.supported_tasks is not None:
                submission.supported_tasks = payload.supported_tasks
            await submission.save()

            existing = await Model.filter(name__iexact=submission.name).first()
            if not existing:
                await Model.create(
                    name=submission.name,
                    description=submission.description,
                    paper_url=submission.paper_url,
                    github_url=submission.github_url,
                    paper_title=submission.paper_title,
                    publication_year=submission.publication_year,
                )
            else:
                existing.description = submission.description
                existing.paper_url = submission.paper_url
                existing.github_url = submission.github_url
                existing.paper_title = submission.paper_title
                existing.publication_year = submission.publication_year
                await existing.save()

            if submission.file:
                await promote_file_to_published(submission.file)

            await ModelSubmissionAuditLog.create(
                model_submission=submission,
                action="approved",
                performed_by=current_admin,
                notes=payload.admin_notes or "Model approved by admin",
            )
        elif payload.status == "deletion_approved":
            submission.approval_status = "rejected"
            submission.is_published = False
            submission.reviewed_by = current_admin
            submission.reviewed_at = datetime.now(timezone.utc)
            submission.admin_notes = payload.admin_notes
            await submission.save()

            await Model.filter(name__iexact=submission.name).delete()

            if submission.file:
                await mark_file_for_cleanup(submission.file)

            await ModelSubmissionAuditLog.create(
                model_submission=submission,
                action="deletion_approved",
                performed_by=current_admin,
                notes=payload.admin_notes or "Model deletion approved by admin; removed from leaderboard",
            )
        elif payload.status == "deletion_rejected":
            submission.approval_status = "approved"
            submission.is_published = True
            submission.reviewed_by = current_admin
            submission.reviewed_at = datetime.now(timezone.utc)
            submission.admin_notes = payload.admin_notes
            await submission.save()

            await ModelSubmissionAuditLog.create(
                model_submission=submission,
                action="deletion_rejected",
                performed_by=current_admin,
                notes=payload.admin_notes or "Model deletion request rejected by admin",
            )
        else:  # "rejected"
            submission.approval_status = "rejected"
            submission.is_published = False
            submission.reviewed_by = current_admin
            submission.reviewed_at = datetime.now(timezone.utc)
            submission.admin_notes = payload.admin_notes
            if payload.supported_tasks is not None:
                submission.supported_tasks = payload.supported_tasks
            await submission.save()

            if submission.file:
                await mark_file_for_cleanup(submission.file)

            await ModelSubmissionAuditLog.create(
                model_submission=submission,
                action="rejected",
                performed_by=current_admin,
                notes=payload.admin_notes or "Model rejected by admin",
            )

    return await build_model_submission_read(submission)


@router.get("/admin/models/submissions/{uuid_str}/audit-trail", response_model=List[ModelAuditLogRead])
async def get_model_audit_trail(
    uuid_str: str,
    current_admin: User = Depends(get_current_admin)
):
    """Fetches audit trail for a model submission."""
    submission = await ModelSubmission.get_or_none(uuid=uuid_str)
    if not submission:
        raise HTTPException(status_code=404, detail="Model submission not found")

    logs = await ModelSubmissionAuditLog.filter(model_submission=submission).prefetch_related("performed_by").order_by("-created_at")
    return [
        ModelAuditLogRead(
            uuid=str(log.uuid),
            action=log.action,
            performed_by_username=log.performed_by.username if log.performed_by else None,
            notes=log.notes,
            created_at=log.created_at,
        )
        for log in logs
    ]


@router.delete("/models/submissions/{uuid_str}", status_code=status.HTTP_200_OK)
async def delete_model_submission(
    uuid_str: str,
    current_user: User = Depends(get_current_user)
):
    """Deletes a model proposal. Users can delete their own pending proposals; admins can delete any."""
    submission = await ModelSubmission.get_or_none(uuid=uuid_str).prefetch_related("submitted_by", "file")
    if not submission:
        raise HTTPException(status_code=404, detail="Model proposal not found")

    is_owner = submission.submitted_by and submission.submitted_by.id == current_user.id
    is_admin = current_user.role in ["admin", "superadmin"]

    if not is_admin:
        if not is_owner:
            raise HTTPException(status_code=403, detail="You do not have permission to delete this submission")
        if submission.approval_status != "pending":
            raise HTTPException(status_code=400, detail="Cannot delete a submission that has already been reviewed")

    async with in_transaction():
        if submission.file:
            await mark_file_for_cleanup(submission.file)
        await ModelSubmissionAuditLog.filter(model_submission=submission).delete()
        await submission.delete()

    return {"message": "Model proposal deleted successfully"}
