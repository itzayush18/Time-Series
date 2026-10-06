#!/usr/bin/env python3
"""
benchmark/download_datasets.py
===============================
Downloads all benchmark datasets from your Cloudflare R2 bucket
into benchmark/tsl/dataset/.

Reads R2 credentials from backend.env or environment variables:
  - R2_ACCOUNT_ID
  - R2_BUCKET
  - R2_ACCESS_KEY_ID
  - R2_SECRET_ACCESS_KEY

Usage on GPU machine:
    python benchmark/download_datasets.py
"""

import argparse
import os
import sys
from pathlib import Path

# Load environment variables from backend.env
BENCHMARK_DIR = Path(__file__).parent.resolve()
REPO_ROOT = BENCHMARK_DIR.parent
TSL_DIR = BENCHMARK_DIR / "tsl"
DATASET_DIR = TSL_DIR / "dataset"

# Look for backend.env in common locations
for env_path in [
    REPO_ROOT / "backend.env",
    REPO_ROOT / "backend" / ".env",
    REPO_ROOT / ".env",
]:
    if env_path.exists():
        try:
            from dotenv import load_dotenv
            load_dotenv(env_path)
            print(f"Loaded credentials from: {env_path}")
            break
        except ImportError:
            # Fallback naive env parser if dotenv not yet installed
            with open(env_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        os.environ.setdefault(k.strip(), v.strip())
            print(f"Loaded credentials from: {env_path}")
            break


def get_r2_client():
    account_id = os.getenv("R2_ACCOUNT_ID", "").strip()
    bucket_name = os.getenv("R2_BUCKET", "time-series").strip()
    access_key = os.getenv("R2_ACCESS_KEY_ID", "").strip()
    secret_key = os.getenv("R2_SECRET_ACCESS_KEY", "").strip()

    missing = []
    if not account_id: missing.append("R2_ACCOUNT_ID")
    if not bucket_name: missing.append("R2_BUCKET")
    if not access_key: missing.append("R2_ACCESS_KEY_ID")
    if not secret_key: missing.append("R2_SECRET_ACCESS_KEY")

    if missing:
        print(f"ERROR: Missing R2 credentials in backend.env: {', '.join(missing)}")
        print("Please ensure your backend.env contains:")
        print("  R2_ACCOUNT_ID=...")
        print("  R2_BUCKET=time-series")
        print("  R2_ACCESS_KEY_ID=...")
        print("  R2_SECRET_ACCESS_KEY=...")
        sys.exit(1)

    try:
        import boto3
        from botocore.config import Config
    except ImportError:
        print("boto3 not found. Installing boto3...")
        import subprocess
        subprocess.run([sys.executable, "-m", "pip", "install", "boto3"], check=True)
        import boto3
        from botocore.config import Config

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
    parser.add_argument("--force", action="store_true", help="Re-download files even if size matches")
    args = parser.parse_args()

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

    downloaded = 0
    skipped = 0
    bytes_downloaded = 0

    for idx, (key, rel_path, size) in enumerate(objects_to_download, start=1):
        target_path = dest_dir / rel_path
        target_path.parent.mkdir(parents=True, exist_ok=True)

        if not args.force and target_path.exists() and target_path.stat().st_size == size:
            print(f"  [{idx:2d}/{len(objects_to_download):2d}] [SKIP] {rel_path} ({format_size(size)})")
            skipped += 1
            continue

        print(f"  [{idx:2d}/{len(objects_to_download):2d}] Downloading {rel_path} ({format_size(size)}) ...", end="", flush=True)
        try:
            client.download_file(bucket, key, str(target_path))
            print(" [DONE]")
            downloaded += 1
            bytes_downloaded += size
        except Exception as e:
            print(f" [FAILED: {e}]")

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
    print(f"\nAll datasets ready for benchmarking!")


if __name__ == "__main__":
    main()
