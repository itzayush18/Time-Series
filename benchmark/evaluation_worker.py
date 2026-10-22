#!/usr/bin/env python3
"""Poll the API queue and execute uploaded models on a dedicated Linux GPU host."""
import argparse
import hashlib
import json
import os
import re
import shutil
import signal
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit

import httpx

from download_datasets import get_r2_client
from protocol import load_environment, sha256_file
from storage import download_object, safe_target


def request(client, method, path, *, retry=True, **kwargs):
    # A repeated completion is safe: the API locks the job and checks report_hash.
    attempts = 5 if retry else 1
    for attempt in range(attempts):
        try:
            response = client.request(method, path, **kwargs)
            if response.status_code < 500:
                response.raise_for_status()
                return response
            response.raise_for_status()
        except (httpx.TransportError, httpx.HTTPStatusError) as exc:
            if isinstance(exc, httpx.HTTPStatusError) and exc.response.status_code < 500:
                raise
            if attempt == attempts - 1:
                raise
            time.sleep(2 ** attempt)


def stop_container(name):
    try:
        subprocess.run(["docker", "rm", "-f", name], capture_output=True, timeout=20)
    except (OSError, subprocess.TimeoutExpired):
        pass  # The lease fences this attempt even if the Docker daemon is down.


def save_report(state, job, payload):
    """Persist completion before transmission; never replace it with a failure on timeout."""
    state = Path(state)
    outbox = state / "outbox"
    outbox.mkdir(parents=True, exist_ok=True, mode=0o700)
    suffix = hashlib.sha256(job["lease_token"].encode()).hexdigest()[:16]
    target = outbox / f"{job['uuid']}-{suffix}.json"
    temporary = target.with_suffix(".tmp")
    with os.fdopen(os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as handle:
        json.dump({"job_id": job["uuid"], "payload": payload}, handle, allow_nan=False)
        handle.flush()
        os.fsync(handle.fileno())
    temporary.replace(target)
    return target


def deliver_report(client, path):
    record = json.loads(path.read_text(encoding="utf-8"))
    try:
        request(client, "POST", f"/worker/evaluations/{record['job_id']}/complete", json=record["payload"])
    except httpx.HTTPStatusError as exc:
        if exc.response.status_code in {404, 409, 422}:
            # Keep evidence for the operator, but never retry a fenced/invalid report.
            path.replace(path.with_suffix(".rejected"))
            print(f"Report for {record['job_id']} rejected ({exc.response.status_code}); retained for inspection", flush=True)
            return False
        raise
    path.replace(path.with_suffix(".delivered"))
    return True


def flush_reports(client, state):
    for path in sorted((Path(state) / "outbox").glob("*.json")):
        deliver_report(client, path)


def preflight(client, args, image):
    api = request(client, "GET", "/worker/evaluations/preflight").json()
    r2, bucket = get_r2_client()
    r2.head_bucket(Bucket=bucket)
    response = subprocess.run(["docker", "run", "--rm", "--init", "--network", "none", "--gpus", args.gpus,
                               "--read-only", "--user", "65534:65534", "--cap-drop", "ALL",
                               "--security-opt", "no-new-privileges", "--tmpfs", "/tmp:rw,exec,nosuid,size=1g,mode=1777",
                               "-e", "HOME=/tmp", "-e", "MPLCONFIGDIR=/tmp/matplotlib", image,
                               "python", "/opt/benchmark/worker_preflight.py"],
                              capture_output=True, text=True, timeout=180)
    if response.returncode:
        # No secrets or submitted code are passed to this diagnostic container.
        raise RuntimeError("Image/CUDA preflight failed:\n" + response.stderr[-4000:])
    lines = [line.partition("=")[2] for line in response.stdout.splitlines() if line.startswith("EVALUATION_PREFLIGHT=")]
    if len(lines) != 1 or json.loads(lines[0])["recipe_digest"] != api["recipe_digest"]:
        raise RuntimeError("API and worker image recipe catalogues differ; deploy matching builds")
    print("Preflight passed: queue schema/auth, R2 bucket, pinned image sources, CUDA and task imports. No training started.")


def evaluate(client, job, args, image):
    spec, token = job["specification"], job["lease_token"]
    base = f"/worker/evaluations/{job['uuid']}"
    stop, lost = threading.Event(), threading.Event()
    attempt_id = job["uuid"] + "-" + hashlib.sha256(token.encode()).hexdigest()[:12]
    container_name = "ts-evaluation-" + attempt_id
    report_path = None

    def keep_alive():
        while not stop.wait(30):
            try:
                request(client, "POST", base + "/heartbeat", json={"lease_token": token}, timeout=10)
            except httpx.HTTPError:
                lost.set()
                stop_container(container_name)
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
                if lost.is_set():
                    raise ValueError("Worker lease lost during preparation")
                prefix = "r2://" + bucket + "/"
                if not item["storage_path"].startswith(prefix):
                    raise ValueError("Dataset bucket differs from worker configuration")
                target = safe_target(data, item["path"])
                if not re.fullmatch(r"[a-f0-9]{64}", item["sha256"]):
                    raise ValueError("Invalid dataset checksum")
                cached = safe_target(Path(args.cache).resolve() / item["sha256"], item["path"])
                cached_valid = cached.is_file() and cached.stat().st_size == item["size"] and sha256_file(cached) == item["sha256"]
                if not cached_valid:
                    head = r2.head_object(Bucket=bucket, Key=item["storage_path"][len(prefix):])
                    if head["ContentLength"] != item["size"]:
                        raise ValueError("Remote dataset size differs from the approved snapshot")
                    download_object(r2, bucket, item["storage_path"][len(prefix):], cached, force=True)
                if not cached_valid and (cached.stat().st_size != item["size"] or sha256_file(cached) != item["sha256"]):
                    raise ValueError("Dataset differs from approved snapshot; re-sync and requeue")
                target.parent.mkdir(parents=True, exist_ok=True)
                try:
                    # The container mount is read-only and cache refresh replaces
                    # files atomically. Share verified bytes when on one volume.
                    os.link(cached, target)
                except OSError:
                    shutil.copy2(cached, target)
            (inputs / "specification.json").write_text(json.dumps(spec), encoding="utf-8")
            for path in root.rglob("*"):
                path.chmod(0o755 if path.is_dir() else 0o444)
            command = ["docker", "run", "--rm", "--init", "--log-driver", "none", "--name", container_name,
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
            log_dir = Path(args.state) / "logs"
            log_dir.mkdir(parents=True, exist_ok=True, mode=0o700)
            log_path = log_dir / (attempt_id + ".log")
            with os.fdopen(os.open(log_path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as log, subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT) as proc:
                timed_out = threading.Event()

                def timeout():
                    timed_out.set()
                    stop_container(container_name)
                    proc.kill()

                timer = threading.Timer(args.timeout, timeout)
                timer.start()
                try:
                    while line := proc.stdout.readline(1024 * 1024):
                        log_bytes += len(line)
                        if log_bytes > 64 * 1024 * 1024:
                            timeout()
                            raise ValueError("Evaluation exceeded 64 MiB log limit")
                        log.write(line)
                        log.flush()
                        if line.startswith(b"EVALUATION_RESULT="):
                            report = json.loads(line.partition(b"=")[2])
                    rc = proc.wait()
                except BaseException:
                    stop_container(container_name)
                    if proc.poll() is None:
                        proc.kill()
                    raise
                finally:
                    timer.cancel()
            if lost.is_set():
                raise ValueError("Worker lease lost")
            if timed_out.is_set():
                raise ValueError("Evaluation exceeded its time limit")
            if rc or not report or report.get("status") != "succeeded":
                raise ValueError("Model execution failed; check model compatibility with the selected TSL recipe")
            report["worker_log"] = "logs/" + log_path.name
            report_path = save_report(args.state, job, {"lease_token": token, "status": "succeeded", "result": report})
            return deliver_report(client, report_path)
    except Exception as exc:
        if report_path is not None:
            raise  # Preserve the original report for outbox recovery.
        if not lost.is_set():
            # Do not send exception strings containing remote URLs or credentials.
            message = str(exc) if isinstance(exc, ValueError) else type(exc).__name__ + ": worker preparation or upload failed"
            report_path = save_report(args.state, job, {"lease_token": token, "status": "failed", "error": message[:2000]})
            deliver_report(client, report_path)
        return False
    finally:
        stop.set()
        heartbeat.join(timeout=35)
        stop_container(container_name)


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
    parser.add_argument("--state", default=str(Path(__file__).resolve().parent / "results/evaluation-worker"))
    parser.add_argument("--preflight", action="store_true", help="Check API queue schema/auth, R2 access and image CUDA/imports without claiming a job or training")
    args = parser.parse_args()
    token, url = os.getenv("EVALUATION_WORKER_TOKEN", ""), os.getenv("API_URL", "")
    if len(token) < 32 or not url or not args.image:
        parser.error("Set API_URL, EVALUATION_WORKER_TOKEN (32+ characters), and EVALUATION_IMAGE")
    parsed = urlsplit(url)
    if parsed.username or parsed.password or parsed.query or parsed.fragment or not parsed.hostname:
        parser.error("API_URL must be a base URL without credentials, query or fragment")
    if parsed.scheme != "https" and not (parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1"}):
        parser.error("Remote worker API connections require HTTPS")
    if os.name != "posix":
        parser.error("Run the evaluation supervisor on the dedicated Linux GPU host")
    if args.timeout <= 0 or args.cpus <= 0:
        parser.error("--timeout and --cpus must be positive")
    state = Path(args.state).resolve()
    state.mkdir(parents=True, exist_ok=True, mode=0o700)
    state.chmod(0o700)
    # Validate R2 configuration before claiming work; this raises SystemExit on
    # missing credentials rather than abandoning a newly acquired lease.
    get_r2_client()
    # Resolve the configured image once. Mutable tags cannot change a running worker.
    image = subprocess.check_output(["docker", "image", "inspect", "--format", "{{.Id}}", args.image], text=True).strip()
    if not re.fullmatch(r"sha256:[a-f0-9]{64}", image):
        parser.error("Could not resolve evaluation image digest")
    with httpx.Client(base_url=url.rstrip("/") + "/", headers={"Authorization": "Bearer " + token}, timeout=60) as client:
        if args.preflight:
            preflight(client, args, image)
            return
        # Advisory process lock releases on crashes; state/cache must be unique
        # per supervisor. Do not manually delete lock files while a worker runs.
        import fcntl
        lock = (state / "supervisor.lock").open("a")
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            parser.error("Another supervisor is using this state directory")
        def shutdown(signum, frame):
            raise KeyboardInterrupt
        signal.signal(signal.SIGTERM, shutdown)
        preflight(client, args, image)
        while True:
            try:
                flush_reports(client, state)
                # Claim is not an idempotent operation. On response loss let its
                # lease expire rather than retrying and claiming additional jobs.
                job = request(client, "POST", "/worker/evaluations/claim", retry=False).json()
                if job:
                    print(f"Evaluating job {job['uuid']}", flush=True)
                    succeeded = evaluate(client, job, args, image)
                    if args.once and not succeeded:
                        raise SystemExit(1)
            except (httpx.HTTPError, ValueError) as exc:
                print(f"Worker request failed ({type(exc).__name__}); retrying", flush=True)
                if args.once:
                    raise SystemExit(1)
            if args.once:
                return
            time.sleep(10)


if __name__ == "__main__":
    main()
