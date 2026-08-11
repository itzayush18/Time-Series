import os
import shutil
import hashlib
import uuid
from pathlib import Path
from fastapi import UploadFile, HTTPException, status
from app.models.models import StoredFile

# Configuration
UPLOAD_BASE_DIR = Path(os.getenv("UPLOAD_STORAGE_DIR", "uploads")).resolve()

# Legacy flat dirs (kept for backward compat with existing stored_files rows)
TEMP_UPLOAD_DIR = UPLOAD_BASE_DIR / "temp"
PUBLISHED_UPLOAD_DIR = UPLOAD_BASE_DIR / "published"

# Typed subdirs
DATASET_TEMP_DIR = UPLOAD_BASE_DIR / "datasets" / "temp"
DATASET_PUBLISHED_DIR = UPLOAD_BASE_DIR / "datasets" / "published"
MODEL_TEMP_DIR = UPLOAD_BASE_DIR / "models" / "temp"
MODEL_PUBLISHED_DIR = UPLOAD_BASE_DIR / "models" / "published"

MAX_FILE_SIZE_BYTES = 500 * 1024 * 1024  # 500 MB

ALLOWED_DATASET_EXTENSIONS = {
    ".csv", ".tsv", ".parquet", ".json", ".zip",
    ".tar.gz", ".tgz", ".h5", ".npz", ".nc", ".txt"
}

ALLOWED_MODEL_EXTENSIONS = {
    ".pt", ".pth", ".pkl", ".onnx", ".h5", ".safetensors",
    ".bin", ".zip", ".tar.gz", ".tgz", ".json"
}

# Keep the old set as alias so any existing callers still work
ALLOWED_EXTENSIONS = ALLOWED_DATASET_EXTENSIONS


def ensure_upload_dirs():
    TEMP_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    PUBLISHED_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    DATASET_TEMP_DIR.mkdir(parents=True, exist_ok=True)
    DATASET_PUBLISHED_DIR.mkdir(parents=True, exist_ok=True)
    MODEL_TEMP_DIR.mkdir(parents=True, exist_ok=True)
    MODEL_PUBLISHED_DIR.mkdir(parents=True, exist_ok=True)

async def save_uploaded_file(file: UploadFile, file_type: str = "dataset") -> StoredFile:
    """Streams uploaded file to typed temp storage, calculates SHA-256, validates extension and size.

    Args:
        file: The uploaded file.
        file_type: Either 'dataset' or 'model'. Controls storage location and allowed extensions.
    """
    ensure_upload_dirs()

    if file_type == "model":
        allowed_exts = ALLOWED_MODEL_EXTENSIONS
        temp_dir = MODEL_TEMP_DIR
        default_name = "uploaded_model.pt"
    else:
        allowed_exts = ALLOWED_DATASET_EXTENSIONS
        temp_dir = DATASET_TEMP_DIR
        default_name = "uploaded_dataset.csv"

    filename = file.filename or default_name
    ext = Path(filename).suffix.lower()
    if filename.endswith(".tar.gz"):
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

    sha256_hash = hashlib.sha256()
    file_size = 0

    try:
        with open(file_path, "wb") as buffer:
            while chunk := await file.read(1024 * 1024):  # 1MB chunks
                file_size += len(chunk)
                if file_size > MAX_FILE_SIZE_BYTES:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"File exceeds maximum allowed size of 500 MB."
                    )
                sha256_hash.update(chunk)
                buffer.write(chunk)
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

    return stored_file


async def promote_file_to_published(stored_file: StoredFile) -> StoredFile:
    """Moves stored file from temp to published directory and updates DB record."""
    if stored_file.status == "published":
        return stored_file  # Idempotent

    current_path = Path(stored_file.storage_path)
    if not current_path.is_absolute():
        current_path = (UPLOAD_BASE_DIR.parent / current_path).resolve()

    target_dir = PUBLISHED_UPLOAD_DIR / str(stored_file.uuid)
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / stored_file.original_filename

    if current_path.exists() and current_path != target_path:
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
