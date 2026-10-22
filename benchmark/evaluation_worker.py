#!/usr/bin/env python3
"""Poll the API queue and execute uploaded models on a dedicated Linux GPU host."""
import argparse
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
from pathlib import Path

import httpx

from download_datasets import get_r2_client
from protocol import load_environment, sha256_file
from storage import download_object, safe_target


def request(client, method, path, **kwargs):
    # A repeated completion is safe: the API locks the job and checks report_hash.
    for attempt in range(5):
        try:
            response = client.request(method, path, **kwargs)
            if response.status_code < 500:
                response.raise_for_status()
                return response
            response.raise_for_status()
        except (httpx.TransportError, httpx.HTTPStatusError) as exc:
            if isinstance(exc, httpx.HTTPStatusError) and exc.response.status_code < 500:
                raise
            if attempt == 4:
                raise
            time.sleep(2 ** attempt)


def evaluate(client, job, args, image):
    spec, token = job["specification"], job["lease_token"]
    base = f"/worker/evaluations/{job['uuid']}"
    stop, lost = threading.Event(), threading.Event()
    container_name = "ts-evaluation-" + job["uuid"]

    def keep_alive():
        while not stop.wait(30):
            try:
                request(client, "POST", base + "/heartbeat", json={"lease_token": token})
            except httpx.HTTPError:
                lost.set()
                subprocess.run(["docker", "rm", "-f", container_name], capture_output=True)
                return

    heartbeat = threading.Thread(target=keep_alive, daemon=True)
    heartbeat.start()
    try:
        with tempfile.TemporaryDirectory(prefix="ts-evaluation-") as directory:
            root = Path(directory)
            root.chmod(0o755)
            inputs, data = root / "input", root / "data"
            inputs.mkdir(mode=0o755)
            data.mkdir(mode=0o755)
            model_path = inputs / "submission.py"
            with client.stream("GET", base + "/model", headers={"X-Evaluation-Lease": token}) as response:
                response.raise_for_status()
                size = 0
                with model_path.open("wb") as handle:
                    for chunk in response.iter_bytes():
                        size += len(chunk)
                        if size > spec["model_size"]:
                            raise ValueError("Model download exceeds recorded size")
                        handle.write(chunk)
            if size != spec["model_size"] or sha256_file(model_path) != spec["model_sha256"]:
                raise ValueError("Model download checksum mismatch")
            r2, bucket = get_r2_client()
            for item in spec["dataset_files"]:
                prefix = "r2://" + bucket + "/"
                if not item["storage_path"].startswith(prefix):
                    raise ValueError("Dataset bucket differs from worker configuration")
                target = safe_target(data, item["path"])
                if not re.fullmatch(r"[a-f0-9]{64}", item["sha256"]):
                    raise ValueError("Invalid dataset checksum")
                cached = safe_target(Path(args.cache).resolve() / item["sha256"], item["path"])
                if not cached.is_file() or cached.stat().st_size != item["size"] or sha256_file(cached) != item["sha256"]:
                    download_object(r2, bucket, item["storage_path"][len(prefix):], cached, force=True)
                if cached.stat().st_size != item["size"] or sha256_file(cached) != item["sha256"]:
                    raise ValueError("Dataset differs from approved snapshot; re-sync and requeue")
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(cached, target)
            (inputs / "specification.json").write_text(json.dumps(spec), encoding="utf-8")
            for path in root.rglob("*"):
                path.chmod(0o755 if path.is_dir() else 0o444)
            command = ["docker", "run", "--rm", "--name", container_name,
                       "--gpus", args.gpus, "--network", "none", "--read-only", "--user", "65534:65534",
                       "--cap-drop", "ALL", "--security-opt", "no-new-privileges", "--pids-limit", "512",
                       "--memory", args.memory, "--cpus", str(args.cpus), "--shm-size", "2g",
                       "--tmpfs", f"/tmp:rw,exec,nosuid,size={args.scratch_size},mode=1777",
                       "--mount", f"type=bind,src={inputs},dst=/input,readonly",
                       "--mount", f"type=bind,src={data},dst=/data,readonly",
                       "-e", "HOME=/tmp", "-e", "MPLCONFIGDIR=/tmp/matplotlib",
                       "-e", "EVALUATION_IMAGE_DIGEST=" + image,
                       image, "python", "/opt/benchmark/submission_entrypoint.py"]
            if lost.is_set():
                raise ValueError("Worker lease lost during preparation")
            # Bound logs to avoid a submitted model filling host memory/disk.
            report = None
            log_bytes = 0
            with subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT) as proc:
                timed_out = threading.Event()

                def timeout():
                    timed_out.set()
                    subprocess.run(["docker", "rm", "-f", container_name], capture_output=True)
                    proc.kill()

                timer = threading.Timer(args.timeout, timeout)
                timer.start()
                try:
                    while line := proc.stdout.readline(1024 * 1024):
                        log_bytes += len(line)
                        if log_bytes > 64 * 1024 * 1024:
                            timeout()
                            raise ValueError("Evaluation exceeded 64 MiB log limit")
                        if line.startswith(b"EVALUATION_RESULT="):
                            report = json.loads(line.partition(b"=")[2])
                    rc = proc.wait()
                finally:
                    timer.cancel()
            if lost.is_set():
                raise ValueError("Worker lease lost")
            if timed_out.is_set():
                raise ValueError("Evaluation exceeded its time limit")
            if rc or not report or report.get("status") != "succeeded":
                raise ValueError("Model execution failed; check model compatibility with the selected TSL recipe")
            request(client, "POST", base + "/complete", json={"lease_token": token, "status": "succeeded", "result": report})
    except Exception as exc:
        if not lost.is_set():
            # Do not send exception strings containing remote URLs or credentials.
            message = str(exc) if isinstance(exc, ValueError) else type(exc).__name__ + ": worker preparation or upload failed"
            request(client, "POST", base + "/complete", json={"lease_token": token, "status": "failed", "error": message[:2000]})
    finally:
        stop.set()
        heartbeat.join(timeout=35)
        subprocess.run(["docker", "rm", "-f", container_name], capture_output=True)


def main():
    load_environment()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--once", action="store_true")
    parser.add_argument("--image", default=os.getenv("EVALUATION_IMAGE", ""))
    parser.add_argument("--gpus", default="device=0")
    parser.add_argument("--memory", default="32g")
    parser.add_argument("--cpus", type=int, default=8)
    parser.add_argument("--scratch-size", default="24g")
    parser.add_argument("--timeout", type=int, default=21600)
    parser.add_argument("--cache", default=str(Path(__file__).resolve().parent / "results/evaluation-cache"))
    args = parser.parse_args()
    token, url = os.getenv("EVALUATION_WORKER_TOKEN", ""), os.getenv("API_URL", "")
    if len(token) < 32 or not url or not args.image:
        parser.error("Set API_URL, EVALUATION_WORKER_TOKEN (32+ characters), and EVALUATION_IMAGE")
    if not url.startswith("https://") and not url.startswith(("http://localhost:", "http://127.0.0.1:")):
        parser.error("Remote worker API connections require HTTPS")
    # Resolve the configured image once. Mutable tags cannot change a running worker.
    image = subprocess.check_output(["docker", "image", "inspect", "--format", "{{.Id}}", args.image], text=True).strip()
    if not re.fullmatch(r"sha256:[a-f0-9]{64}", image):
        parser.error("Could not resolve evaluation image digest")
    with httpx.Client(base_url=url.rstrip("/"), headers={"Authorization": "Bearer " + token}, timeout=60) as client:
        while True:
            try:
                job = request(client, "POST", "/worker/evaluations/claim").json()
                if job:
                    print(f"Evaluating job {job['uuid']}", flush=True)
                    evaluate(client, job, args, image)
            except (httpx.HTTPError, ValueError) as exc:
                print(f"Worker request failed ({type(exc).__name__}); retrying", flush=True)
                if args.once:
                    raise SystemExit(1)
            if args.once:
                return
            time.sleep(10)


if __name__ == "__main__":
    main()
