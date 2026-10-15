#!/usr/bin/env python3
"""Upload only successful, traceable benchmark results; dry runs are entirely offline."""
import argparse
import json
import os
import re
from pathlib import Path

from protocol import BENCHMARK_DIR, dataset_name, digest, load_environment
from run_benchmark import valid_metrics


TASK_MAP = {
    "long_term_forecast": "long_term_forecasting", "short_term_forecast": "short_term_forecasting",
    "imputation": "imputation", "anomaly_detection": "anomaly_detection", "classification": "classification",
}
DATASET_NAME_MAP = {"Exchange-Rate": "Exchange", "electricity": "ECL", "SWAT": "SWaT"}


def entry_payloads(entry):
    if entry.get("rc") != 0 or entry.get("status") != "succeeded":
        raise ValueError("Run did not complete successfully")
    task = entry.get("task_tsl")
    if task not in TASK_MAP or not valid_metrics(entry.get("metrics", {}), task):
        raise ValueError("Missing or invalid task metrics")
    run_id = entry.get("run_id", "")
    provenance = entry.get("provenance") or {}
    identity_keys = ("protocol", "config", "script_sha256", "dataset_files", "environment")
    if not re.fullmatch(r"[a-f0-9]{64}", run_id) or not all(k in provenance for k in identity_keys):
        raise ValueError("Legacy result has no complete experiment provenance; rerun the benchmark")
    if digest({k: provenance[k] for k in identity_keys}) != run_id:
        raise ValueError("Experiment identity does not match provenance")
    config = provenance["config"]
    if entry.get("model") != config.get("model") or task != config.get("task_name"):
        raise ValueError("Model/task does not match provenance")
    if entry.get("dataset") != dataset_name(config):
        raise ValueError("Dataset does not match provenance")
    lookback = config["seq_len"] if task in {"long_term_forecast", "short_term_forecast", "imputation"} else None
    horizon = config["pred_len"] if task in {"long_term_forecast", "short_term_forecast"} else None
    mask = config["mask_rate"] if task == "imputation" else None
    for name, expected in (("lookback_window", lookback), ("horizon", horizon), ("mask_rate", mask)):
        if entry.get(name) != expected:
            raise ValueError(f"{name} does not match provenance")
    return [{"model_name": entry["model"], "dataset_name": DATASET_NAME_MAP.get(entry["dataset"], entry["dataset"]),
             "task_name": TASK_MAP[task], "metric_name": metric, "value": value,
             "prediction_horizon": horizon, "lookback_window": lookback, "mask_rate": mask,
             "run_id": run_id, "provenance": provenance} for metric, value in entry["metrics"].items()]


def login(api_url, username, password):
    import httpx

    response = httpx.post(f"{api_url}/auth/login", json={"username": username, "password": password, "admin_login": True}, timeout=30)
    response.raise_for_status()
    return response.json()["access_token"]


def main():
    load_environment()
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api_url", default=os.getenv("API_URL", "http://localhost:8000"))
    parser.add_argument("--username", default=os.getenv("SUPERADMIN_USERNAME", "superadmin"))
    parser.add_argument("--password", default=os.getenv("SUPERADMIN_PASSWORD"))
    parser.add_argument("--token", default=os.getenv("BENCHMARK_API_TOKEN"))
    parser.add_argument("--results_file", default=str(BENCHMARK_DIR / "results" / "results.json"))
    parser.add_argument("--dry_run", action="store_true")
    parser.add_argument("--skip_errors", action="store_true")
    args = parser.parse_args()
    raw = json.loads(Path(args.results_file).read_text(encoding="utf-8"))
    payloads, skipped = [], 0
    for entry in raw:
        try:
            payloads.extend(entry_payloads(entry))
        except (ValueError, KeyError, TypeError) as exc:
            print(f"[SKIP] {entry.get('model')}/{entry.get('dataset')}: {exc}")
            skipped += 1
    if not payloads:
        parser.error("No successful results with complete provenance to upload")
    if args.dry_run:
        for payload in payloads:
            print(json.dumps({k: v for k, v in payload.items() if k != "provenance"}, allow_nan=False))
        print(f"Dry run: metrics={len(payloads)}, skipped_runs={skipped}")
        return
    if not args.token and not args.password:
        parser.error("Set SUPERADMIN_PASSWORD or supply --token")
    import httpx

    api_url = args.api_url.rstrip("/")
    token = args.token or login(api_url, args.username, args.password)
    errors = posted = 0
    with httpx.Client(headers={"Authorization": f"Bearer {token}"}, timeout=30, follow_redirects=True) as client:
        response = client.get(f"{api_url}/openapi.json")
        response.raise_for_status()
        properties = response.json()["components"]["schemas"]["ResultCreate"]["properties"]
        if not {"run_id", "mask_rate", "provenance"}.issubset(properties):
            parser.error("Backend schema lacks benchmark provenance fields; deploy the matching backend/database schema before upload")
        response = client.get(f"{api_url}/models")
        response.raise_for_status()
        existing = {m["name"] for m in response.json()}
        for payload in payloads:
            try:
                model = payload["model_name"]
                if model not in existing:
                    response = client.post(f"{api_url}/models", json={"name": model})
                    response.raise_for_status()
                    existing.add(model)
                response = client.post(f"{api_url}/results", json=payload)
                response.raise_for_status()
                posted += 1
            except httpx.HTTPError as exc:
                errors += 1
                if not args.skip_errors:
                    raise
                print(f"[ERROR] {payload['model_name']}/{payload['dataset_name']}/{payload['metric_name']}: {exc}")
    print(f"Uploaded metrics={posted}, skipped_runs={skipped}, errors={errors}")
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
