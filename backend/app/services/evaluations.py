"""Leased evaluation jobs; worker reports remain private until admin review."""
import hashlib
import json
import re
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path

from fastapi import HTTPException
from tortoise.expressions import Q
from tortoise.transactions import in_transaction

from app.models.models import (Dataset, EvaluationJob, Metric, Model, ModelSubmission,
                               ModelSubmissionAuditLog, Task)
from app.services.task_metrics import allowed_metric_names
from app.repositories.repos import ResultRepository
from app.services.file_service import check_submission_file

TASKS = {"long_term_forecast": "long_term_forecasting", "short_term_forecast": "short_term_forecasting",
         "imputation": "imputation", "classification": "classification", "anomaly_detection": "anomaly_detection"}
METRICS = {"long_term_forecast": {"MSE", "MAE"}, "short_term_forecast": {"SMAPE", "MASE", "OWA"},
           "imputation": {"MSE", "MAE"}, "classification": {"Accuracy"},
           "anomaly_detection": {"F1", "Precision", "Recall"}}


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()).hexdigest()


def recipes():
    return json.loads((Path(__file__).resolve().parents[1] / "evaluation_recipes.json").read_text(encoding="utf-8"))


def view(job):
    spec = job.specification
    return {"uuid": str(job.uuid), "submission_uuid": str(spec["submission_uuid"]), "status": job.status,
            "task": spec["task"], "dataset": spec["dataset"], "recipe_id": spec["recipe"]["id"],
            "attempts": job.attempts, "error": job.error, "created_at": job.created_at,
            "updated_at": job.updated_at, "lease_expires_at": job.lease_expires_at,
            "metrics": (job.result_payload or {}).get("metrics"),
            "run_id": (job.result_payload or {}).get("run_id"),
            "reviewed_at": job.reviewed_at, "review_notes": job.review_notes}


async def current_submission(spec):
    submission = await ModelSubmission.get_or_none(uuid=spec["submission_uuid"]).prefetch_related("file")
    dataset = await Dataset.get_or_none(id=spec["dataset_id"])
    model = await Model.get_or_none(id=spec["model_id"])
    task = await Task.get_or_none(id=spec["task_id"])
    if (not submission or submission.approval_status != "approved" or not submission.is_published
            or not submission.file or submission.file.status != "published" or str(submission.file_id) != spec["file_uuid"]
            or submission.file.checksum_sha256 != spec["model_sha256"]
            or submission.updated_at.isoformat() != spec["submission_revision"]
            or not model or model.name != spec["model"]
            or not task or task.name != spec["task"]
            or not dataset or dataset.name != spec["dataset"] or not dataset.is_published or dataset.approval_status != "approved"):
        raise HTTPException(409, "Approval, model or dataset changed; create a new evaluation after review")
    return submission


async def enqueue(payload, admin):
    recipe = next((r for r in recipes() if r["id"] == payload.recipe_id), None)
    if not recipe:
        raise HTTPException(422, "Unknown evaluation recipe")
    exp = recipe["experiment"]
    task_name = TASKS[exp["task_tsl"]]
    async with in_transaction():
        submission = await ModelSubmission.filter(uuid=payload.submission_uuid).select_for_update().first()
        if not submission:
            raise HTTPException(404, "Submission not found")
        await submission.fetch_related("file")
        if submission.approval_status != "approved" or not submission.is_published or not submission.file or submission.file.status != "published":
            raise HTTPException(409, "Approve a submission with an uploaded Python model first")
        if task_name not in (submission.supported_tasks or []):
            raise HTTPException(422, "Task is not approved for this model")
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 _.\-]{0,127}", submission.name):
            raise HTTPException(422, "Evaluation model names must be 1–128 letters, digits, spaces, dots, underscores or hyphens, starting with a letter or digit")
        await check_submission_file(submission.file, "model", [task_name])
        dataset = await Dataset.filter(name=exp["dataset"], approval_status="approved", is_published=True).first()
        model = await Model.filter(name=submission.name).first()
        task = await Task.get_or_none(name=task_name)
        if not dataset or not model or not task:
            raise HTTPException(409, "Recipe dataset, task or published model is missing from the catalogue")
        allowed = await allowed_metric_names(task.id)
        if allowed is not None and not METRICS[exp["task_tsl"]].issubset(allowed):
            raise HTTPException(409, "Configure all recipe metrics for this task before queueing")
        if set(await Metric.filter(name__in=METRICS[exp["task_tsl"]]).values_list("name", flat=True)) != METRICS[exp["task_tsl"]]:
            raise HTTPException(409, "Recipe metrics are missing from the catalogue")
        stored = await dataset.stored_files.all()
        manifest = []
        for path in recipe["files"]:
            matches = [f for f in stored if f.storage_path.startswith("r2://") and f.storage_path.endswith("/datasets/" + path)]
            if len(matches) != 1:
                raise HTTPException(409, f"Sync dataset file to R2 before queueing: {path}")
            f = matches[0]
            if f.file_size_bytes <= 0 or not re.fullmatch(r"[a-f0-9]{64}", f.checksum_sha256):
                raise HTTPException(409, f"Dataset file has invalid size/checksum metadata: {path}")
            manifest.append({"path": path, "size": f.file_size_bytes, "sha256": f.checksum_sha256,
                             "storage_path": f.storage_path})
        spec = {"submission_uuid": str(submission.uuid), "submission_revision": submission.updated_at.isoformat(),
                "file_uuid": str(submission.file_id), "model_sha256": submission.file.checksum_sha256,
                "model_size": submission.file.file_size_bytes, "model": model.name, "model_id": model.id,
                "task": task_name, "task_id": task.id, "dataset": dataset.name, "dataset_id": dataset.id,
                "recipe": recipe, "dataset_files": manifest}
        existing = await EvaluationJob.filter(submission=submission, status__in=["queued", "running", "awaiting_review", "succeeded"])
        for job in existing:
            if job.specification == spec:
                return view(job)
        job = await EvaluationJob.create(submission=submission, requested_by=admin, specification=spec)
        await ModelSubmissionAuditLog.create(model_submission=submission, action="evaluation_queued", performed_by=admin,
                                             notes=f"Evaluation {job.uuid}: {task_name}/{dataset.name}")
        return view(job)


async def claim():
    now = datetime.now(timezone.utc)
    async with in_transaction():
        while True:
            job = await EvaluationJob.filter(Q(status="queued") | Q(status="running", lease_expires_at__lt=now)).select_for_update(skip_locked=True).order_by("created_at").first()
            if not job:
                return None
            try:
                await current_submission(job.specification)
                if job.attempts >= 3:
                    raise HTTPException(409, "Worker lease expired three times; queue a new evaluation")
            except HTTPException as exc:
                job.status, job.error = "failed", exc.detail
                await job.save()
                continue
            token = secrets.token_urlsafe(32)
            job.status, job.lease_hash = "running", digest(token)
            job.attempts += 1
            job.lease_expires_at = now + timedelta(minutes=5)
            job.error = None
            await job.save()
            return {**view(job), "lease_token": token, "specification": job.specification}


async def leased_job(job_id, token, completed=False):
    job = await EvaluationJob.filter(uuid=job_id).select_for_update().first()
    if not job:
        raise HTTPException(404, "Evaluation not found")
    if not job.lease_hash or not secrets.compare_digest(job.lease_hash, digest(token)):
        raise HTTPException(409, "Evaluation lease no longer belongs to this worker")
    if completed and job.status in {"awaiting_review", "succeeded", "rejected", "failed"}:
        return job
    if job.status != "running" or job.lease_expires_at <= datetime.now(timezone.utc):
        raise HTTPException(409, "Evaluation lease expired or was cancelled")
    return job


def validate_result(spec, result):
    import math
    exp = spec["recipe"]["experiment"]
    config = {**exp["config"], "model": spec["model"]}
    provenance = result.get("provenance", {})
    expected_files = [{k: f[k] for k in ("path", "size", "sha256")} for f in spec["dataset_files"]]
    expected_protocol = {**spec["recipe"]["protocol"], "name": spec["recipe"]["protocol"]["name"] + "/submission-v1"}
    if (result.get("status") != "succeeded" or type(result.get("rc")) is not int or result.get("rc") != 0
            or result.get("model") != spec["model"] or result.get("dataset") != spec["dataset"]
            or result.get("task_tsl") != exp["task_tsl"]
            or provenance.get("config") != config or provenance.get("protocol") != expected_protocol
            or provenance.get("script_sha256") != exp["script_sha256"]
            or provenance.get("dataset_files") != expected_files):
        raise ValueError("Result does not match the approved experiment")
    environment = provenance.get("environment", {})
    if environment.get("submission_sha256") != spec["model_sha256"] or not re.fullmatch(r"sha256:[a-f0-9]{64}", str(environment.get("image_digest", ""))):
        raise ValueError("Missing uploaded model or container identity")
    identity = {k: provenance[k] for k in ("protocol", "config", "script_sha256", "dataset_files", "environment")}
    if result.get("run_id") != digest(identity):
        raise ValueError("Run identity does not match provenance")
    task = exp["task_tsl"]
    dimensions = {"lookback_window": config["seq_len"] if task in {"long_term_forecast", "short_term_forecast", "imputation"} else None,
                  "horizon": config["pred_len"] if task in {"long_term_forecast", "short_term_forecast"} else None,
                  "mask_rate": config["mask_rate"] if task == "imputation" else None}
    if any(result.get(key) != expected for key, expected in dimensions.items()):
        raise ValueError("Result dimensions do not match the approved recipe")
    metrics = result.get("metrics", {})
    if set(metrics) != METRICS[exp["task_tsl"]]:
        raise ValueError("Incomplete task metrics")
    for name, value in metrics.items():
        if type(value) not in (int, float) or not math.isfinite(value) or value < 0 or (name in {"Accuracy", "F1", "Precision", "Recall"} and value > 1):
            raise ValueError("Invalid metric value")
    return config, provenance, metrics


async def finish(job_id, payload):
    try:
        report_hash = digest(payload.model_dump(exclude={"lease_token"}))
    except ValueError:
        raise HTTPException(422, "Non-finite result values")
    async with in_transaction():
        job = await leased_job(job_id, payload.lease_token, completed=True)
        if job.status in {"awaiting_review", "succeeded", "rejected", "failed"}:
            if job.report_hash != report_hash:
                raise HTTPException(409, "A different report already completed this evaluation")
            return view(job)
        spec = job.specification
        # Serialize report acceptance against changes to the approved submission.
        await ModelSubmission.filter(id=job.submission_id).select_for_update().first()
        await current_submission(spec)
        if payload.status == "succeeded":
            try:
                validate_result(spec, payload.result or {})
            except (ValueError, KeyError, TypeError, AttributeError) as exc:
                raise HTTPException(422, str(exc))
            job.result_payload = payload.result
        job.status = "awaiting_review" if payload.status == "succeeded" else "failed"
        job.error = payload.error if payload.status == "failed" else None
        job.report_hash = report_hash
        await job.save()
        await ModelSubmissionAuditLog.create(model_submission_id=job.submission_id, action="evaluation_" + job.status,
                                             notes=f"Evaluation {job.uuid}: {spec['task']}/{spec['dataset']}")
        return view(job)


async def review(job_id, payload, admin):
    """The only queue path that writes public Result rows; all metrics commit together."""
    desired = "succeeded" if payload.decision == "approved" else "rejected"
    async with in_transaction():
        job = await EvaluationJob.filter(uuid=job_id).select_for_update().first()
        if not job:
            raise HTTPException(404, "Evaluation not found")
        if job.status == desired:
            return view(job)
        if job.status != "awaiting_review":
            raise HTTPException(409, "Only completed evaluations awaiting review can be approved or rejected")
        spec = job.specification
        if payload.decision == "approved":
            await ModelSubmission.filter(id=job.submission_id).select_for_update().first()
            await current_submission(spec)
            try:
                config, provenance, metrics = validate_result(spec, job.result_payload or {})
            except (ValueError, KeyError, TypeError, AttributeError) as exc:
                raise HTTPException(422, str(exc))
            task = spec["recipe"]["experiment"]["task_tsl"]
            allowed = await allowed_metric_names(spec["task_id"])
            if allowed is not None and not set(metrics).issubset(allowed):
                raise HTTPException(409, "Task metric configuration changed")
            for name, value in metrics.items():
                metric = await Metric.get_or_none(name=name)
                if not metric:
                    raise HTTPException(409, "Metric was removed")
                # Re-approval of identical bytes may reproduce an existing run ID.
                # Serialize across submissions sharing the published model and
                # preserve the repository's update semantics for that experiment.
                await Model.filter(id=spec["model_id"]).select_for_update().first()
                await ResultRepository.create(model_id=spec["model_id"], dataset_id=spec["dataset_id"], task_id=spec["task_id"],
                                    metric_id=metric.id, value=value, run_id=job.result_payload["run_id"], provenance=provenance,
                                    lookback_window=config["seq_len"] if task in {"long_term_forecast", "short_term_forecast", "imputation"} else None,
                                    prediction_horizon=config["pred_len"] if task in {"long_term_forecast", "short_term_forecast"} else None,
                                    mask_rate=config["mask_rate"] if task == "imputation" else None)
        job.status = desired
        job.reviewed_by = admin
        job.reviewed_at = datetime.now(timezone.utc)
        job.review_notes = payload.notes
        await job.save()
        await ModelSubmissionAuditLog.create(model_submission_id=job.submission_id, performed_by=admin,
                                             action="evaluation_" + payload.decision,
                                             notes=f"Evaluation {job.uuid}: {payload.notes or payload.decision}")
        return view(job)
