"""Runs only inside the credential-free evaluation container."""
import importlib.metadata
import json
import os
import platform
import shutil
import sys
from pathlib import Path

from protocol import sha256_file, sha256_source


def main():
    import torch
    import protocol
    import run_benchmark

    spec = json.loads(Path("/input/specification.json").read_text())
    from worker_preflight import verify_image
    recipes = verify_image()
    if spec["recipe"] not in recipes:
        raise ValueError("Worker image does not contain the requested recipe; rebuild it")
    script = protocol.TSL_DIR / spec["recipe"]["experiment"]["script"]
    if sha256_source(script) != spec["recipe"]["experiment"]["script_sha256"]:
        raise ValueError("Worker script differs from pinned recipe")
    if sha256_file("/input/submission.py") != spec["model_sha256"]:
        raise ValueError("Uploaded model checksum mismatch")
    if not torch.cuda.is_available():
        raise ValueError("CUDA GPU is required")
    # Upstream writes relative result/M4 directories. Give each container its own
    # disposable checkout without modifying the pinned image or host checkout.
    work = Path("/tmp/tsl")
    shutil.copytree(protocol.TSL_DIR, work)
    protocol.TSL_DIR = run_benchmark.TSL_DIR = work
    os.environ["SUBMISSION_MODEL_NAME"] = spec["model"]
    os.environ["SUBMISSION_TSL_DIR"] = str(work)
    exp = spec["recipe"]["experiment"]
    exp["model"] = spec["model"]
    exp["config"]["model"] = spec["model"]
    exp["args"] = protocol.set_arg(exp["args"], "model", spec["model"])
    manifest = [{k: f[k] for k in ("path", "size", "sha256")} for f in spec["dataset_files"]]
    for item in manifest:
        path = Path("/data") / item["path"]
        if path.stat().st_size != item["size"] or sha256_file(path) != item["sha256"]:
            raise ValueError("Dataset checksum mismatch")
    pinned = spec["recipe"]["protocol"]
    pinned["name"] += "/submission-v1"
    environment = {"python": platform.python_version(), "platform": platform.platform(),
                   "gpu": torch.cuda.get_device_name(0), "cuda": torch.version.cuda,
                   "submission_sha256": spec["model_sha256"], "image_digest": os.environ["EVALUATION_IMAGE_DIGEST"],
                   "worker_sha256": run_benchmark.worker_hashes(),
                   "packages": {d.metadata['Name']: d.version for d in importlib.metadata.distributions() if d.metadata.get('Name')}}
    result = run_benchmark.run_experiment(exp, pinned, "/data", Path("/tmp/output"), manifest, environment)
    # The trusted host captures this report; no shared writable host filesystem.
    print("EVALUATION_RESULT=" + json.dumps(result, allow_nan=False), flush=True)
    return 0 if result["status"] == "succeeded" else 1


if __name__ == "__main__":
    sys.exit(main())
