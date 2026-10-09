#!/usr/bin/env python3
"""Download and verify benchmark datasets from R2 using benchmark.env or process configuration."""
import argparse
import json
import os
import sys
from pathlib import Path

from protocol import TSL_DIR, load_environment
from storage import download_object, safe_target, save_cache

DATASET_DIR = TSL_DIR / "dataset"


def get_r2_client():
    account_id = os.getenv("R2_ACCOUNT_ID", "").strip()
    bucket_name = os.getenv("R2_BUCKET", "").strip()
    access_key = os.getenv("R2_ACCESS_KEY_ID", "").strip()
    secret_key = os.getenv("R2_SECRET_ACCESS_KEY", "").strip()

    missing = []
    if not account_id: missing.append("R2_ACCOUNT_ID")
    if not bucket_name: missing.append("R2_BUCKET")
    if not access_key: missing.append("R2_ACCESS_KEY_ID")
    if not secret_key: missing.append("R2_SECRET_ACCESS_KEY")

    if missing:
        print(f"Missing R2 configuration in benchmark.env or environment: {', '.join(missing)}")
        sys.exit(1)

    try:
        import boto3
        from botocore.config import Config
    except ImportError as exc:
        raise SystemExit("Install the worker dependencies with pip install -r benchmark/requirements.txt") from exc

    endpoint_url = os.getenv("R2_ENDPOINT") or f"https://{account_id}.r2.cloudflarestorage.com"
    client = boto3.client(
        "s3",
        endpoint_url=endpoint_url,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name="auto",
        config=Config(
            signature_version="s3v4",
            retries={"max_attempts": 5, "mode": "standard"},
            request_checksum_calculation="when_required",
            response_checksum_validation="when_required",
        ),
    )
    return client, bucket_name


def format_size(bytes_num):
    for unit in ["B", "KB", "MB", "GB"]:
        if bytes_num < 1024.0:
            return f"{bytes_num:.1f} {unit}"
        bytes_num /= 1024.0
    return f"{bytes_num:.1f} TB"


def main():
    parser = argparse.ArgumentParser(description="Download datasets from Cloudflare R2")
    parser.add_argument("--prefix", default="datasets/", help="Prefix in R2 bucket (default: datasets/)")
    parser.add_argument("--dest", default=str(DATASET_DIR), help="Local destination directory")
    parser.add_argument("--force", action="store_true", help="Re-download files even if the cached checksum matches")
    args = parser.parse_args()
    load_environment()

    dest_dir = Path(args.dest)
    dest_dir.mkdir(parents=True, exist_ok=True)

    client, bucket = get_r2_client()
    prefix = args.prefix.rstrip("/") + "/"

    print(f"\nConnecting to R2 bucket '{bucket}' ...")
    paginator = client.get_paginator("list_objects_v2")

    objects_to_download = []
    total_bytes = 0

    for page in paginator.paginate(Bucket=bucket, Prefix=prefix):
        for obj in page.get("Contents", []):
            key = obj["Key"]
            size = obj["Size"]
            if key.endswith("/"):
                continue  # skip directory marker objects
            rel_path = key[len(prefix):]  # strip "datasets/"
            objects_to_download.append((key, rel_path, size))
            total_bytes += size

    print(f"Found {len(objects_to_download)} dataset file(s) ({format_size(total_bytes)}) in R2.\n")

    cache_path = dest_dir / ".r2-downloads.json"
    cached = json.loads(cache_path.read_text(encoding="utf-8")) if cache_path.exists() else {}
    downloaded = 0
    errors = 0
    skipped = 0
    bytes_downloaded = 0

    for idx, (key, rel_path, size) in enumerate(objects_to_download, start=1):
        try:
            target_path = safe_target(dest_dir, rel_path)
            action, record = download_object(client, bucket, key, target_path, cached.get(key), args.force)
            cached[key] = record
            save_cache(cache_path, cached)
            downloaded += action == "downloaded"
            skipped += action == "skipped"
            bytes_downloaded += size if action == "downloaded" else 0
            print(f"  [{idx}/{len(objects_to_download)}] [{action.upper()}] {rel_path}")
        except Exception as exc:
            errors += 1
            print(f"  [FAILED] {rel_path}: {exc}")

    # If SWAT or SWaT exists, ensure both casings exist on Linux
    swat_mixed = dest_dir / "SWaT"
    swat_upper = dest_dir / "SWAT"
    if swat_mixed.exists() and not swat_upper.exists():
        try:
            swat_upper.symlink_to("SWaT")
        except Exception:
            pass
    elif swat_upper.exists() and not swat_mixed.exists():
        try:
            swat_mixed.symlink_to("SWAT")
        except Exception:
            pass

    print(f"\nSummary:")
    print(f"  Destination: {dest_dir}")
    print(f"  Downloaded:  {downloaded} files ({format_size(bytes_downloaded)})")
    print(f"  Skipped:     {skipped} files (already up to date)")
    if errors or not objects_to_download:
        print(f"Download incomplete: errors={errors}, objects={len(objects_to_download)}")
        raise SystemExit(1)
    print("Dataset cache downloaded and verified.")


if __name__ == "__main__":
    main()
