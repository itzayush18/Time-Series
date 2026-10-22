import uuid
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, status, Query
from fastapi.responses import FileResponse
from tortoise.transactions import in_transaction

from app.auth import get_current_user, get_current_admin, get_user_from_token_or_param
from app.models.models import Dataset, StoredFile, DatasetAuditLog, ModelSubmission, User
from app.schemas.schemas import (
    StoredFileRead,
    DatasetSubmissionCreate,
    DatasetRead,
    DatasetReviewPayload,
    DatasetAuditLogRead,
    DuplicateWarning,
)
from app.services.file_service import (
    save_uploaded_file,
    promote_file_to_published,
    mark_file_for_cleanup,
    resolve_stored_path,
    check_submission_file,
)
from app.services.upload_checks import check_submission_metadata
from app.services.duplicate_detector import detect_duplicates_for_dataset

router = APIRouter(tags=["Dataset Submissions"])


async def build_dataset_read(dataset: Dataset) -> DatasetRead:
    """Helper to convert Dataset ORM model to DatasetRead schema with preloaded relations."""
    await dataset.fetch_related("file", "submitted_by", "reviewed_by")
    
    file_data = None
    if dataset.file:
        file_data = StoredFileRead(
            uuid=str(dataset.file.uuid),
            original_filename=dataset.file.original_filename,
            storage_path=dataset.file.storage_path,
            mime_type=dataset.file.mime_type,
            file_size_bytes=dataset.file.file_size_bytes,
            checksum_sha256=dataset.file.checksum_sha256,
            status=dataset.file.status,
            created_at=dataset.file.created_at,
        )

    return DatasetRead(
        id=dataset.id,
        uuid=str(dataset.uuid),
        name=dataset.name,
        domain=dataset.domain,
        description=dataset.description,
        time_series_count=dataset.time_series_count,
        frequency=dataset.frequency,
        variables_count=dataset.variables_count,
        content=dataset.content,
        license=dataset.license,
        citation=dataset.citation,
        doi=dataset.doi,
        homepage=dataset.homepage,
        paper_url=dataset.paper_url,
        authors=dataset.authors,
        publication_year=dataset.publication_year,
        tags=dataset.tags,
        supported_tasks=dataset.supported_tasks,
        approval_status=dataset.approval_status,
        is_published=dataset.is_published,
        file_uuid=str(dataset.file.uuid) if dataset.file else None,
        file=file_data,
        submitted_by_username=dataset.submitted_by.username if dataset.submitted_by else None,
        reviewed_by_username=dataset.reviewed_by.username if dataset.reviewed_by else None,
        reviewed_at=dataset.reviewed_at,
        admin_notes=dataset.admin_notes,
        created_at=dataset.created_at,
    )

# ----------------- User Routes -----------------

@router.post("/datasets/upload-file", response_model=StoredFileRead, status_code=status.HTTP_201_CREATED)
async def upload_dataset_file(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user)
):
    """Streams file upload, generates SHA-256 checksum, and stores temporary file entry."""
    stored_file = await save_uploaded_file(file)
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

@router.post("/datasets/submit", response_model=DatasetRead, status_code=status.HTTP_201_CREATED)
async def submit_dataset_proposal(
    payload: DatasetSubmissionCreate,
    current_user: User = Depends(get_current_user)
):
    """Standard user submits dataset proposal. Created with pending approval status."""
    await check_submission_metadata(payload, "dataset")
    file_obj = None
    if payload.file_uuid:
        file_obj = await StoredFile.get_or_none(uuid=payload.file_uuid)
        if not file_obj:
            raise HTTPException(status_code=404, detail="Uploaded file not found")
        # A published dataset's file_uuid is public, so without this a user could
        # attach someone else's live file and have it moved or marked for cleanup
        # when their own submission is rejected or deleted.
        if file_obj.status != "temp":
            raise HTTPException(status_code=400, detail="That file is already attached to a submission")

    if file_obj:
        await check_submission_file(file_obj, "dataset", payload.supported_tasks or [])

    async with in_transaction():
        dataset = await Dataset.create(
            uuid=uuid.uuid4(),
            name=payload.name.strip(),
            domain=payload.domain.strip(),
            description=payload.description,
            time_series_count=payload.time_series_count,
            frequency=payload.frequency,
            variables_count=payload.variables_count,
            content=payload.content,
            license=payload.license,
            citation=payload.citation,
            doi=payload.doi,
            homepage=payload.homepage,
            paper_url=payload.paper_url,
            authors=payload.authors,
            publication_year=payload.publication_year,
            tags=payload.tags,
            supported_tasks=payload.supported_tasks,
            file=file_obj,
            approval_status="pending",
            is_published=False,
            submitted_by=current_user,
        )

        await DatasetAuditLog.create(
            dataset=dataset,
            action="submitted",
            performed_by=current_user,
            notes="Dataset proposal submitted by user",
        )

    return await build_dataset_read(dataset)

@router.get("/datasets/my-submissions", response_model=List[DatasetRead])
async def get_my_submissions(current_user: User = Depends(get_current_user)):
    """Returns list of dataset proposals submitted by the logged-in user."""
    datasets = await Dataset.filter(submitted_by=current_user).order_by("-created_at")
    res = []
    for d in datasets:
        res.append(await build_dataset_read(d))
    return res

# ----------------- Admin Routes -----------------

@router.get("/admin/datasets/submissions", response_model=List[DatasetRead])
async def list_dataset_submissions(
    status_filter: Optional[str] = Query(None, alias="status"),
    current_admin: User = Depends(get_current_admin)
):
    """Admin endpoint to list dataset proposals, optionally filtered by status (pending, approved, rejected)."""
    query = Dataset.all().order_by("-created_at")
    if status_filter:
        query = query.filter(approval_status=status_filter)
    
    datasets = await query
    res = []
    for d in datasets:
        res.append(await build_dataset_read(d))
    return res

@router.get("/admin/datasets/submissions/{uuid_str}/duplicates", response_model=List[DuplicateWarning])
async def check_submission_duplicates(
    uuid_str: str,
    current_admin: User = Depends(get_current_admin)
):
    """Runs duplicate detector for a dataset proposal."""
    dataset = await Dataset.get_or_none(uuid=uuid_str)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset proposal not found")
    
    return await detect_duplicates_for_dataset(dataset)

@router.post("/admin/datasets/submissions/{uuid_str}/review", response_model=DatasetRead)
async def review_dataset_submission(
    uuid_str: str,
    payload: DatasetReviewPayload,
    current_admin: User = Depends(get_current_admin)
):
    """Atomic, idempotent endpoint for admins to approve or reject a dataset proposal."""
    dataset = await Dataset.get_or_none(uuid=uuid_str).prefetch_related("file")
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset proposal not found")

    # Idempotency check: if already in requested status, return early
    if dataset.approval_status == payload.status and dataset.is_published == (payload.status == "approved"):
        return await build_dataset_read(dataset)

    async with in_transaction():
        if payload.status == "approved":
            dataset.approval_status = "approved"
            dataset.is_published = True
            dataset.reviewed_by = current_admin
            dataset.reviewed_at = datetime.now(timezone.utc)
            dataset.admin_notes = payload.admin_notes
            await dataset.save()

            if dataset.file:
                await promote_file_to_published(dataset.file)

            await DatasetAuditLog.create(
                dataset=dataset,
                action="approved",
                performed_by=current_admin,
                notes=payload.admin_notes or "Dataset approved by admin",
            )
        else:
            dataset.approval_status = "rejected"
            dataset.is_published = False
            dataset.reviewed_by = current_admin
            dataset.reviewed_at = datetime.now(timezone.utc)
            dataset.admin_notes = payload.admin_notes
            await dataset.save()

            if dataset.file:
                await mark_file_for_cleanup(dataset.file)

            await DatasetAuditLog.create(
                dataset=dataset,
                action="rejected",
                performed_by=current_admin,
                notes=payload.admin_notes or "Dataset rejected by admin",
            )

    return await build_dataset_read(dataset)

@router.get("/admin/datasets/submissions/{uuid_str}/audit-trail", response_model=List[DatasetAuditLogRead])
async def get_dataset_audit_trail(
    uuid_str: str,
    current_admin: User = Depends(get_current_admin)
):
    """Fetches audit trail for a dataset."""
    dataset = await Dataset.get_or_none(uuid=uuid_str)
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset not found")

    logs = await DatasetAuditLog.filter(dataset=dataset).prefetch_related("performed_by").order_by("-created_at")
    res = []
    for log in logs:
        res.append(DatasetAuditLogRead(
            uuid=str(log.uuid),
            action=log.action,
            performed_by_username=log.performed_by.username if log.performed_by else None,
            notes=log.notes,
            created_at=log.created_at,
        ))
    return res


@router.delete("/datasets/submissions/{uuid_str}", status_code=status.HTTP_200_OK)
async def delete_dataset_submission(
    uuid_str: str,
    current_user: User = Depends(get_current_user)
):
    """Deletes a dataset proposal. Users can delete their own pending proposals; admins can delete any."""
    dataset = await Dataset.get_or_none(uuid=uuid_str).prefetch_related("submitted_by", "file")
    if not dataset:
        raise HTTPException(status_code=404, detail="Dataset proposal not found")

    is_owner = dataset.submitted_by and dataset.submitted_by.id == current_user.id
    is_admin = current_user.role in ["admin", "superadmin"]

    if not is_admin:
        if not is_owner:
            raise HTTPException(status_code=403, detail="You do not have permission to delete this submission")
        if dataset.approval_status != "pending":
            raise HTTPException(status_code=400, detail="Cannot delete a submission that has already been reviewed")

    async with in_transaction():
        if dataset.file:
            await mark_file_for_cleanup(dataset.file)
        await DatasetAuditLog.filter(dataset=dataset).delete()
        await dataset.delete()

    return {"message": "Dataset proposal deleted successfully"}


@router.get("/files/download/{file_uuid}")
async def download_stored_file(
    file_uuid: str,
    current_user: User = Depends(get_user_from_token_or_param)
):
    """Streams an uploaded file to an admin, the submitter, or any signed-in user
    if the file belongs to something already published."""
    stored_file = await StoredFile.get_or_none(uuid=file_uuid)
    if not stored_file:
        raise HTTPException(status_code=404, detail="File record not found")

    # Being signed in is not authorization: without this check any account could
    # pull another user's pending or rejected submission by guessing the uuid.
    if current_user.role not in ("admin", "superadmin"):
        published = {"is_published": True, "approval_status": "approved"}
        allowed = (
            await Dataset.filter(file=stored_file, submitted_by=current_user).exists()
            or await ModelSubmission.filter(file=stored_file, submitted_by=current_user).exists()
            or await Dataset.filter(file=stored_file, **published).exists()
            or await ModelSubmission.filter(file=stored_file, **published).exists()
        )
        if not allowed:
            raise HTTPException(status_code=403, detail="You do not have permission to download this file")

    file_path = resolve_stored_path(stored_file)
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File content not found on disk")

    return FileResponse(
        path=str(file_path),
        filename=stored_file.original_filename,
        media_type=stored_file.mime_type or "application/octet-stream"
    )

