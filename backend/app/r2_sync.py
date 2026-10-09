"""Upload the local dataset corpus to Cloudflare R2 and map every object to its
`datasets` row through `stored_files`.

    python -m app.r2_sync --check      # verify credentials and bucket, then exit
    python -m app.r2_sync --dry-run    # print the plan, no uploads, no DB writes
    python -m app.r2_sync              # upload, then map
    python -m app.r2_sync --source /path/to/tsl/dataset

The bucket is private and nothing here is served publicly, so `storage_path`
holds an `r2://<bucket>/<key>` reference instead of a local path and
`file_service.resolve_stored_path` refuses it rather than reporting a
misleading "missing from disk".

Idempotent: an object already in the bucket with the same SHA-256 is not
re-uploaded, and `stored_files` rows are matched on storage_path.
"""
import argparse
import asyncio
import hashlib
import mimetypes
import os
import sys
import time
from pathlib import Path

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

from app.database import init_db, close_db  # importing this runs load_dotenv()
from app.models.models import Dataset, StoredFile

DEFAULT_SOURCE = Path(__file__).resolve().parents[2] / "benchmark" / "tsl" / "dataset"
KEY_PREFIX = "datasets"

# .ts here is the sktime time-series text format; mimetypes calls it MPEG-TS.
MIME_OVERRIDES = {
    ".ts": "text/plain",
    ".npy": "application/octet-stream",
    ".npz": "application/octet-stream",
    ".pkl": "application/octet-stream",
}

# Every M4-* row needs all four: M4-info.csv carries the series ids, frequency,
# horizon and start dates, submission-Naive2.csv is the baseline OWA is scored
# against, and the npz pair is the packaged corpus.
M4_SHARED = ["m4/M4-info.csv", "m4/submission-Naive2.csv", "m4/training.npz", "m4/test.npz"]


def _m4(freq: str) -> list[str]:
    return [f"m4/{freq}-train.csv", f"m4/{freq}-test.csv", *M4_SHARED]


# `datasets`.name -> source paths relative to --source. A trailing "/" takes
# every file in that folder. Explicit rather than derived from the directory
# listing, because one folder feeds several rows (ETT-small, m4) and four names
# differ from their folder (ECL, ILI, Exchange, Weather).
DATASET_FILES: dict[str, list[str]] = {
    "ETTh1": ["ETT-small/ETTh1.csv"],
    "ETTh2": ["ETT-small/ETTh2.csv"],
    "ETTm1": ["ETT-small/ETTm1.csv"],
    "ETTm2": ["ETT-small/ETTm2.csv"],
    "Weather": ["weather/weather.csv", "others/Weather_wide.csv"],
    "ECL": ["electricity/electricity.csv", "others/ECL_wide.csv"],
    "Traffic": ["traffic/traffic.csv", "others/TrafficL_wide.csv"],
    "Exchange": ["exchange_rate/exchange_rate.csv", "others/Exchange_wide.csv"],
    "ILI": ["illness/national_illness.csv", "others/ILI_wide.csv"],
    "M4-Yearly": _m4("Yearly"),
    "M4-Quarterly": _m4("Quarterly"),
    "M4-Monthly": _m4("Monthly"),
    "M4-Weekly": _m4("Weekly"),
    "M4-Daily": _m4("Daily"),
    "M4-Hourly": _m4("Hourly"),
    "SMD": ["SMD/"],
    "MSL": ["MSL/"],
    "SMAP": ["SMAP/"],
    "SWaT": ["SWaT/"],
    "PSM": ["PSM/"],
    "EthanolConcentration": ["EthanolConcentration/"],
    "FaceDetection": ["FaceDetection/"],
    "Handwriting": ["Handwriting/"],
    "Heartbeat": ["Heartbeat/"],
    "JapaneseVowels": ["JapaneseVowels/"],
    "PEMS-SF": ["PEMS-SF/"],
    "SelfRegulationSCP1": ["SelfRegulationSCP1/"],
    "SelfRegulationSCP2": ["SelfRegulationSCP2/"],
    "SpokenArabicDigits": ["SpokenArabicDigits/"],
    "UWaveGestureLibrary": ["UWaveGestureLibrary/"],
    "PEMS03": ["PEMS/PEMS03.npz"],
    "PEMS04": ["PEMS/PEMS04.npz"],
    "PEMS07": ["PEMS/PEMS07.npz"],
    "PEMS08": ["PEMS/PEMS08.npz"],
}

# Byte-identical copies of ETT-small/*.csv, confirmed by sha256, so they are not
# stored a second time. The others/*_wide.csv files are not listed here: those
# hold the same series reshaped to wide format and are genuinely different
# content, so they are attached to their dataset above as an extra file.
DUPLICATE_SOURCES = {
    "others/ETTh1.csv",
    "others/ETTh2.csv",
    "others/ETTm1.csv",
    "others/ETTm2.csv",
}

# Rejected 0-byte submissions left over from manual testing, not real datasets.
IGNORED_DATASET_ROWS = {"test", "tets"}


def human(n: float) -> str:
    for unit in ("B", "KB", "MB"):
        if n < 1024:
            return f"{n:,.0f} {unit}"
        n /= 1024
    return f"{n:,.1f} GB"


def mime_of(path: Path) -> str:
    return (
        MIME_OVERRIDES.get(path.suffix.lower())
        or mimetypes.guess_type(path.name)[0]
        or "application/octet-stream"
    )


def r2_client() -> tuple[object, str]:
    account = os.getenv("R2_ACCOUNT_ID", "").strip()
    bucket = os.getenv("R2_BUCKET", "").strip()
    key_id = os.getenv("R2_ACCESS_KEY_ID", "").strip()
    secret = os.getenv("R2_SECRET_ACCESS_KEY", "").strip()
    missing = [
        name
        for name, value in (
            ("R2_ACCOUNT_ID", account),
            ("R2_BUCKET", bucket),
            ("R2_ACCESS_KEY_ID", key_id),
            ("R2_SECRET_ACCESS_KEY", secret),
        )
        if not value
    ]
    if missing:
        sys.exit(f"Not set in backend.env or environment: {', '.join(missing)}")

    client = boto3.client(
        "s3",
        endpoint_url=os.getenv("R2_ENDPOINT") or f"https://{account}.r2.cloudflarestorage.com",
        aws_access_key_id=key_id,
        aws_secret_access_key=secret,
        region_name="auto",
        config=Config(
            signature_version="s3v4",
            retries={"max_attempts": 5, "mode": "standard"},
            # R2 rejects the CRC32 trailers botocore >=1.36 sends by default.
            request_checksum_calculation="when_required",
            response_checksum_validation="when_required",
        ),
    )
    return client, bucket


def plan(source: Path) -> tuple[dict[str, list[tuple[Path, str]]], list[str]]:
    """Returns (dataset name -> [(local path, r2 key)], names with nothing on disk)."""
    mapped: dict[str, list[tuple[Path, str]]] = {}
    empty: list[str] = []
    for name, patterns in DATASET_FILES.items():
        files: list[Path] = []
        for pattern in patterns:
            target = source / pattern.rstrip("/")
            if pattern.endswith("/"):
                files += sorted(
                    f for f in target.rglob("*") if f.is_file() and f.name != ".DS_Store"
                )
            elif target.is_file():
                files.append(target)
        if files:
            mapped[name] = [
                (f, f"{KEY_PREFIX}/{f.relative_to(source).as_posix()}") for f in files
            ]
        else:
            empty.append(name)
    return mapped, empty


def sha256_of(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        while chunk := handle.read(4 * 1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def upload(client, bucket: str, path: Path, key: str) -> str:
    """Puts the object unless the same SHA-256 content is already there.
    Returns "uploaded" or "present"."""
    size = path.stat().st_size
    checksum = sha256_of(path)
    try:
        existing = client.head_object(Bucket=bucket, Key=key)
        if existing["ContentLength"] == size and existing.get("Metadata", {}).get("sha256") == checksum:
            return "present"
    except ClientError as exc:
        if exc.response["Error"]["Code"] not in ("404", "NoSuchKey", "NotFound"):
            raise
    client.upload_file(str(path), bucket, key, ExtraArgs={"ContentType": mime_of(path), "Metadata": {"sha256": checksum}})
    return "uploaded"


async def write_rows(
    mapped: dict[str, list[tuple[Path, str]]],
    rows: dict[str, Dataset],
    bucket: str,
    objects: dict[str, Path],
    checksums: dict[str, str],
) -> tuple[int, int]:
    """One stored_files row per object, then (re)link every dataset to its files."""
    files: dict[str, StoredFile] = {}
    for key, path in objects.items():
        stored, _ = await StoredFile.update_or_create(
            storage_path=f"r2://{bucket}/{key}",
            defaults={
                "original_filename": path.name,
                "mime_type": mime_of(path),
                "file_size_bytes": path.stat().st_size,
                "checksum_sha256": checksums[key],
                "status": "published",
            },
        )
        files[key] = stored

    links = 0
    for name, dataset_files in mapped.items():
        dataset = rows[name]
        # Rebuilt rather than appended: the join table carries no unique
        # constraint, so a second run would otherwise duplicate every link.
        await dataset.stored_files.clear()
        await dataset.stored_files.add(*(files[key] for _, key in dataset_files))
        links += len(dataset_files)
    return len(files), links


def report(
    source: Path,
    mapped: dict[str, list[tuple[Path, str]]],
    empty: list[str],
    no_row: list[str],
    unmapped: list[str],
    objects: dict[str, Path],
) -> None:
    print("\n=== mapping ===")
    for name, files in sorted(mapped.items()):
        size = sum(path.stat().st_size for path, _ in files)
        folders = sorted({Path(key).parent.as_posix() for _, key in files})
        print(f"  OK       {name:<22} {len(files):>2} file(s) {human(size):>9}  {', '.join(folders)}")
    for name in empty:
        print(f"  MISSING  {name:<22} nothing on disk under {source}")
    for name in no_row:
        print(f"  NO ROW   {name:<22} mapped here but absent from `datasets`")
    for name in unmapped:
        print(f"  UNMAPPED {name:<22} row exists, no source files assigned")
    for path in sorted(source.rglob("*")):
        relative = path.relative_to(source).as_posix()
        key = f"{KEY_PREFIX}/{relative}"
        if not path.is_file() or path.name == ".DS_Store" or key in objects:
            continue
        if relative in DUPLICATE_SOURCES:
            print(f"  DUPLICATE {relative} identical to an already-mapped file, not stored twice")
        else:
            print(f"  STRAY    {relative} on disk, no dataset claims it")
    print(f"  IGNORED  {', '.join(sorted(IGNORED_DATASET_ROWS))} (rejected test submissions)")


def check() -> None:
    client, bucket = r2_client()
    try:
        client.head_bucket(Bucket=bucket)
    except ClientError as exc:
        code = exc.response["Error"]["Code"]
        sys.exit(
            f"R2 check failed on bucket '{bucket}': "
            + {
                "404": "no such bucket",
                "NoSuchBucket": "no such bucket",
                "403": "credentials rejected, or the token is not scoped to this bucket",
                "AccessDenied": "credentials rejected, or the token lacks Object Read & Write",
                "InvalidAccessKeyId": "R2_ACCESS_KEY_ID is wrong",
                "SignatureDoesNotMatch": "R2_SECRET_ACCESS_KEY is wrong",
            }.get(code, code)
        )
    listed = client.list_objects_v2(Bucket=bucket, MaxKeys=1).get("KeyCount", 0)
    print(f"R2 ok: bucket '{bucket}' reachable, currently "
          f"{'not empty' if listed else 'empty'}")


async def sync(source: Path, dry_run: bool) -> None:
    client, bucket = r2_client()
    mapped, empty = plan(source)

    await init_db()
    try:
        rows = {dataset.name: dataset for dataset in await Dataset.all()}
        no_row = sorted(set(mapped) - set(rows))
        for name in no_row:
            del mapped[name]
        unmapped = sorted(set(rows) - set(DATASET_FILES) - IGNORED_DATASET_ROWS)

        # Deduplicated, so a file shared by all six M4 rows uploads once.
        objects = {key: path for files in mapped.values() for path, key in files}
        total = sum(path.stat().st_size for path in objects.values())
        print(f"{len(rows)} dataset rows | {len(mapped)} mapped | "
              f"{len(objects)} objects | {human(total)}")

        if dry_run:
            for name, files in sorted(mapped.items()):
                print(f"  {name}: " + ", ".join(key for _, key in files))
        else:
            checksums: dict[str, str] = {}
            for done, (key, path) in enumerate(sorted(objects.items()), start=1):
                started = time.monotonic()
                state = upload(client, bucket, path, key)
                checksums[key] = sha256_of(path)
                print(f"  [{done:>2}/{len(objects)}] {state:<8} {human(path.stat().st_size):>9} "
                      f"{time.monotonic() - started:6.1f}s  {key}", flush=True)
            stored, links = await write_rows(mapped, rows, bucket, objects, checksums)
            print(f"stored_files rows: {stored} | dataset links: {links}")

        report(source, mapped, empty, no_row, unmapped, objects)
    finally:
        await close_db()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Sync the dataset corpus to Cloudflare R2.")
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--check", action="store_true", help="verify R2 access, then exit")
    parser.add_argument("--dry-run", action="store_true", help="print the plan only")
    args = parser.parse_args()
    if args.check:
        check()
    elif not args.source.is_dir():
        sys.exit(f"--source not found: {args.source}")
    else:
        asyncio.run(sync(args.source, args.dry_run))
