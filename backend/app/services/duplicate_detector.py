from typing import List
from app.models.models import Dataset, StoredFile
from app.schemas.schemas import DuplicateWarning

async def detect_duplicates_for_dataset(dataset: Dataset) -> List[DuplicateWarning]:
    """Inspects a dataset proposal against existing datasets and flags potential duplicates."""
    warnings: List[DuplicateWarning] = []

    # Get all existing active/published datasets excluding current proposal
    existing_datasets = await Dataset.all().prefetch_related("file").exclude(uuid=dataset.uuid)

    current_file_checksum = None
    if dataset.file_id:
        file_obj = await StoredFile.get_or_none(uuid=dataset.file_id)
        if file_obj:
            current_file_checksum = file_obj.checksum_sha256

    clean_name = dataset.name.strip().lower()
    clean_doi = dataset.doi.strip().lower() if dataset.doi else None
    clean_homepage = dataset.homepage.strip().lower() if dataset.homepage else None

    for existing in existing_datasets:
        # Check Name Match
        if existing.name.strip().lower() == clean_name:
            warnings.append(DuplicateWarning(
                match_type="MATCH_NAME",
                existing_dataset_name=existing.name,
                existing_dataset_uuid=str(existing.uuid),
                message=f"Name matches existing dataset '{existing.name}'."
            ))

        # Check DOI Match
        if clean_doi and existing.doi and existing.doi.strip().lower() == clean_doi:
            warnings.append(DuplicateWarning(
                match_type="MATCH_DOI",
                existing_dataset_name=existing.name,
                existing_dataset_uuid=str(existing.uuid),
                message=f"DOI '{dataset.doi}' matches existing dataset '{existing.name}'."
            ))

        # Check Homepage Match
        if clean_homepage and existing.homepage and existing.homepage.strip().lower() == clean_homepage:
            warnings.append(DuplicateWarning(
                match_type="MATCH_HOMEPAGE",
                existing_dataset_name=existing.name,
                existing_dataset_uuid=str(existing.uuid),
                message=f"Homepage URL matches existing dataset '{existing.name}'."
            ))

        # Check Checksum Match
        if current_file_checksum and existing.file and existing.file.checksum_sha256 == current_file_checksum:
            warnings.append(DuplicateWarning(
                match_type="MATCH_CHECKSUM",
                existing_dataset_name=existing.name,
                existing_dataset_uuid=str(existing.uuid),
                message=f"Uploaded file checksum matches existing dataset '{existing.name}' file exact content."
            ))

    return warnings
