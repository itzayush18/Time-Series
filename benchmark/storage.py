"""Verified local caching of R2 objects."""
import json
import re
from pathlib import Path, PurePosixPath
from protocol import sha256_file


def safe_target(destination, relative):
    destination = Path(destination).resolve()
    relative_path = PurePosixPath(relative)
    if not relative or "\\" in relative or relative_path.is_absolute() or any(p in {".", ".."} for p in relative.split("/")) or ":" in relative:
        raise ValueError(f"Unsafe object path: {relative!r}")
    target = destination.joinpath(*relative_path.parts).resolve()
    target.relative_to(destination)
    return target


def download_object(client, bucket, key, target, cached=None, force=False):
    """An ETag identifies a remote revision; SHA-256 verifies its local bytes."""
    head = client.head_object(Bucket=bucket, Key=key)
    size, etag = head["ContentLength"], head.get("ETag")
    remote_sha = head.get("Metadata", {}).get("sha256")
    if remote_sha and not re.fullmatch(r"[a-f0-9]{64}", remote_sha):
        raise ValueError(f"Invalid SHA-256 metadata on {key}")
    if not force and target.is_file() and target.stat().st_size == size:
        expected = remote_sha or (cached or {}).get("sha256")
        same_revision = remote_sha is not None or (etag and (cached or {}).get("etag") == etag)
        if expected and same_revision and sha256_file(target) == expected:
            return "skipped", {"size": size, "etag": etag, "sha256": expected}
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_name(target.name + ".partial")
    try:
        client.download_file(bucket, key, str(temporary))
        actual_sha = sha256_file(temporary)
        if temporary.stat().st_size != size or (remote_sha and actual_sha != remote_sha):
            raise ValueError(f"Downloaded bytes do not match {key}")
        after = client.head_object(Bucket=bucket, Key=key)
        if after.get("ETag") != etag or after["ContentLength"] != size:
            raise ValueError(f"Object changed during download: {key}")
        temporary.replace(target)
    finally:
        temporary.unlink(missing_ok=True)
    return "downloaded", {"size": size, "etag": etag, "sha256": actual_sha}


def save_cache(path, records):
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(records, indent=2), encoding="utf-8")
    temporary.replace(path)
