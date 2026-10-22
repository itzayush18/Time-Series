import os
import shutil
import hashlib
import uuid
from pathlib import Path
from fastapi import UploadFile, HTTPException, status
from app.models.models import StoredFile
from starlette.concurrency import run_in_threadpool
from app.services.upload_checks import MODEL_LIMIT, inspect_upload

# Configuration
UPLOAD_BASE_DIR = Path(os.getenv("UPLOAD_STORAGE_DIR", "uploads")).resolve()

# Keep the published path compatible with existing stored_files rows.
PUBLISHED_UPLOAD_DIR = UPLOAD_BASE_DIR / "published"

DATASET_TEMP_DIR = UPLOAD_BASE_DIR / "datasets" / "temp"
MODEL_TEMP_DIR = UPLOAD_BASE_DIR / "models" / "temp"

MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024  # 500 MB

ALLOWED_DATASET_EXTENSIONS = {
    ".csv", ".tsv", ".parquet", ".json", ".zip",
    ".tar.gz", ".tgz", ".h5", ".npz", ".nc", ".txt"
}

ALLOWED_MODEL_EXTENSIONS = {
    ".py",  # Python model files only (e.g. TimesNet.py, PatchTST.py)
}


async def save_uploaded_file(file: UploadFile, file_type: str = "dataset", tasks=()) -> StoredFile:
    """Streams uploaded file to typed temp storage, calculates SHA-256, validates extension and size.

    Args:
        file: The uploaded file.
        file_type: Either 'dataset' or 'model'. Controls storage location and allowed extensions.
    """
    if file_type == "model":
        allowed_exts = ALLOWED_MODEL_EXTENSIONS
        temp_dir = MODEL_TEMP_DIR
        default_name = "uploaded_model.py"
    else:
        allowed_exts = ALLOWED_DATASET_EXTENSIONS
        temp_dir = DATASET_TEMP_DIR
        default_name = "uploaded_dataset.csv"

    # Starlette does not strip path components from the client-supplied filename,
    # so take the basename only. Without this, "../../../../app/main.py" passes the
    # .py extension check for model uploads and overwrites application source.
    filename = Path((file.filename or default_name).replace("\\", "/")).name or default_name
    ext = Path(filename).suffix.lower()
    if filename.lower().endswith(".tar.gz"):
        ext = ".tar.gz"

    if ext not in allowed_exts:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid file format '{ext}'. Allowed extensions: {', '.join(sorted(allowed_exts))}"
        )

    file_uuid = uuid.uuid4()
    file_dir = temp_dir / str(file_uuid)
    file_dir.mkdir(parents=True, exist_ok=True)
    file_path = file_dir / filename
    # Belt and braces: the basename above already makes escape impossible, but a
    # stored path outside the upload root is what turns into arbitrary file read
    # on download, so refuse it here rather than trusting one check.
    if not file_path.resolve().is_relative_to(UPLOAD_BASE_DIR):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid filename")

    sha256_hash = hashlib.sha256()
    file_size = 0
    size_limit = MODEL_LIMIT if file_type == "model" else MAX_FILE_SIZE_BYTES

    try:
        with open(file_path, "wb") as buffer:
            while chunk := await file.read(1024 * 1024):  # 1MB chunks
                file_size += len(chunk)
                if file_size > size_limit:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Model source must be at most 2 MiB." if file_type == "model" else "Dataset exceeds the 500 MiB upload limit."
                    )
                sha256_hash.update(chunk)
                buffer.write(chunk)
        upload_checks = await run_in_threadpool(inspect_upload, file_path, file_type, tasks)
    except Exception as e:
        if file_path.exists():
            file_path.unlink(missing_ok=True)
        if file_dir.exists():
            shutil.rmtree(file_dir, ignore_errors=True)
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process file upload: {str(e)}"
        )

    checksum = sha256_hash.hexdigest()
    mime_type = file.content_type or "application/octet-stream"

    stored_file = await StoredFile.create(
        uuid=file_uuid,
        original_filename=filename,
        storage_path=str(file_path.relative_to(UPLOAD_BASE_DIR.parent)),
        mime_type=mime_type,
        file_size_bytes=file_size,
        checksum_sha256=checksum,
        status="temp"
    )

    # Returned with this upload response; no schema change or claim of permanent
    # validation. Submission rechecks the actual attached bytes and chosen tasks.
    stored_file.upload_checks = upload_checks

    return stored_file


async def check_submission_file(stored_file: StoredFile, kind: str, tasks=()):
    path = resolve_stored_path(stored_file)
    if not path.is_file():
        raise HTTPException(409, "Attached file is missing. Please upload it again.")

    def verify():
        checksum = hashlib.sha256()
        with path.open("rb") as handle:
            while chunk := handle.read(1024 * 1024):
                checksum.update(chunk)
        if path.stat().st_size != stored_file.file_size_bytes or checksum.hexdigest() != stored_file.checksum_sha256:
            raise HTTPException(409, "Attached file changed after upload. Please upload it again.")
        return inspect_upload(path, kind, tasks)

    return await run_in_threadpool(verify)


R2_PATH_PREFIX = "r2://"


def resolve_stored_path(stored_file: StoredFile) -> Path:
    """Absolute on-disk path for a stored file, guaranteed to sit inside the
    upload root. `storage_path` is data, and rows predating the filename
    hardening above can still contain '..', so every consumer must come through
    here rather than resolving the column directly."""
    if stored_file.storage_path.startswith(R2_PATH_PREFIX):
        # The catalogue corpus lives in R2 (see app/r2_sync.py) and has no local
        # file. Without this the path below joins onto the upload root and the
        # caller reports a misleading "missing from disk".
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This file is stored in object storage, not on local disk.",
        )
    path = Path(stored_file.storage_path)
    if not path.is_absolute():
        path = UPLOAD_BASE_DIR.parent / path
    path = path.resolve()
    if not path.is_relative_to(UPLOAD_BASE_DIR):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Stored file path is outside the upload directory.",
        )
    return path


async def promote_file_to_published(stored_file: StoredFile) -> StoredFile:
    """Moves stored file from temp to published directory and updates DB record."""
    if stored_file.status == "published":
        return stored_file  # Idempotent

    current_path = resolve_stored_path(stored_file)

    target_dir = PUBLISHED_UPLOAD_DIR / str(stored_file.uuid)
    target_dir.mkdir(parents=True, exist_ok=True)
    # Basename only: rows written before the upload path was hardened may still
    # hold a traversing name, and this joins it onto a directory.
    target_path = target_dir / Path(stored_file.original_filename).name

    if not current_path.exists():
        # Rewriting storage_path here would point the row at a file that is not
        # there and report success, so fail the review instead.
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Stored file {stored_file.uuid} is missing from disk; cannot publish.",
        )

    if current_path != target_path:
        shutil.move(str(current_path), str(target_path))
        # Remove empty parent temp dir if empty
        if current_path.parent.exists() and not any(current_path.parent.iterdir()):
            current_path.parent.rmdir()

    stored_file.storage_path = str(target_path.relative_to(UPLOAD_BASE_DIR.parent))
    stored_file.status = "published"
    await stored_file.save()
    return stored_file

async def mark_file_for_cleanup(stored_file: StoredFile) -> StoredFile:
    """Marks file status as cleanup_pending."""
    stored_file.status = "cleanup_pending"
    await stored_file.save()
    return stored_file
