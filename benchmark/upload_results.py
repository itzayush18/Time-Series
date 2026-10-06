#!/usr/bin/env python3
"""
benchmark/upload_results.py
============================
Reads benchmark/results/results.json (produced by run_benchmark.py) and
POSTs every metric value to your leaderboard API.

Usage:

    python upload_results.py \
        --api_url http://localhost:8000

    # Or with an already-obtained token:
    python upload_results.py \\
        --api_url http://localhost:8000 \\
        --token   <jwt>

Options:
    --dry_run      Print what would be uploaded without actually posting.
    --skip_errors  Continue on HTTP errors instead of aborting.
    --results_file Path to results.json (default: ./results/results.json)
"""

import argparse
import json
import os
import sys
from pathlib import Path

BENCHMARK_DIR = Path(__file__).parent.resolve()
REPO_ROOT = BENCHMARK_DIR.parent

for env_path in [
    REPO_ROOT / "backend.env",
    REPO_ROOT / "backend" / ".env",
    REPO_ROOT / ".env",
]:
    if env_path.exists():
        try:
            from dotenv import load_dotenv
            load_dotenv(env_path)
            break
        except ImportError:
            with open(env_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith("#") and "=" in line:
                        k, v = line.split("=", 1)
                        os.environ.setdefault(k.strip(), v.strip())
            break

try:
    import httpx
except ImportError:
    import subprocess, sys as _sys
    subprocess.run([_sys.executable, "-m", "pip", "install", "httpx"], check=True)
    import httpx

# ─── dataset name normalisation ───────────────────────────────────────────────
# TSL task names → your DB task names
TASK_MAP = {
    "long_term_forecast":  "long_term_forecasting",
    "short_term_forecast": "short_term_forecasting",
    "imputation":          "imputation",
    "anomaly_detection":   "anomaly_detection",
    "classification":      "classification",
}

# TSL data names → leaderboard DB dataset names (must match what's seeded in your DB)
DATASET_NAME_MAP = {
    "ETTh1":            "ETTh1",
    "ETTh2":            "ETTh2",
    "ETTm1":            "ETTm1",
    "ETTm2":            "ETTm2",
    "Weather":          "Weather",
    "Exchange":         "Exchange-Rate",
    "Traffic":          "Traffic",
    "ILI":              "ILI",
    "M4-Monthly":       "M4-Monthly",
    "M4-Yearly":        "M4-Yearly",
    "M4-Quarterly":     "M4-Quarterly",
    "M4-Weekly":        "M4-Weekly",
    "M4-Daily":         "M4-Daily",
    "M4-Hourly":        "M4-Hourly",
    "SMD":              "SMD",
    "MSL":              "MSL",
    "SMAP":             "SMAP",
    "SWaT":             "SWaT",
    "PSM":              "PSM",
    "EthanolConcentration": "EthanolConcentration",
    "FaceDetection":        "FaceDetection",
    "Handwriting":          "Handwriting",
    "Heartbeat":            "Heartbeat",
    "JapaneseVowels":       "JapaneseVowels",
    "PEMS-SF":              "PEMS-SF",
    "SelfRegulationSCP1":   "SelfRegulationSCP1",
    "SelfRegulationSCP2":   "SelfRegulationSCP2",
    "SpokenArabicDigits":   "SpokenArabicDigits",
    "UWaveGestureLibrary":  "UWaveGestureLibrary",
}

# ─── helpers ──────────────────────────────────────────────────────────────────

def login(api_url: str, username: str, password: str) -> str:
    resp = httpx.post(
        f"{api_url}/auth/login",
        json={"username": username, "password": password, "admin_login": True},
        timeout=30,
    )
    resp.raise_for_status()
    return resp.json()["access_token"]


def ensure_model(client: httpx.Client, api_url: str, model_name: str, dry_run: bool) -> bool:
    """Create model if it doesn't exist. Returns True if ok."""
    r = client.get(f"{api_url}/models", timeout=10)
    existing = {m["name"] for m in r.json()} if r.is_success else set()
    if model_name in existing:
        return True
    if dry_run:
        print(f"  [DRY] Would create model: {model_name}")
        return True
    r2 = client.post(f"{api_url}/models", json={"name": model_name}, timeout=10)
    if r2.is_success:
        print(f"  [+] Created model: {model_name}")
        return True
    print(f"  [WARN] Could not create model {model_name}: {r2.status_code} {r2.text}")
    return False


def post_result(client: httpx.Client, api_url: str, payload: dict,
                dry_run: bool, skip_errors: bool) -> bool:
    if dry_run:
        print(f"  [DRY] POST /results {payload}")
        return True
    r = client.post(f"{api_url}/results", json=payload, timeout=30)
    if r.is_success:
        return True
    msg = f"  [ERR] {r.status_code}: {r.text[:200]} | payload={payload}"
    if skip_errors:
        print(msg)
        return False
    raise RuntimeError(msg)


# ─── main ─────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Upload benchmark results to leaderboard API")
    parser.add_argument("--api_url",      default=os.getenv("API_URL", "http://localhost:8000"))
    parser.add_argument("--username",     default=os.getenv("SUPERADMIN_USERNAME", "superadmin"))
    parser.add_argument("--password",     default=os.getenv("SUPERADMIN_PASSWORD", "zdDxf_Die3AdoORAHuTiJgBmWlEgzEE1"))
    parser.add_argument("--token",        default=None, help="JWT token (skip login)")
    parser.add_argument("--results_file", default=str(Path(__file__).parent / "results" / "results.json"))
    parser.add_argument("--dry_run",      action="store_true")
    parser.add_argument("--skip_errors",  action="store_true")
    args = parser.parse_args()

    api_url = args.api_url.rstrip("/")
    results_path = Path(args.results_file)
    if not results_path.exists():
        print(f"ERROR: {results_path} not found. Run run_benchmark.py first.")
        sys.exit(1)

    raw = json.loads(results_path.read_text())
    print(f"Loaded {len(raw)} result entries from {results_path}")

    # Obtain token
    if args.token:
        token = args.token
    else:
        print(f"Logging in to {api_url} as {args.username} …")
        token = login(api_url, args.username, args.password)
        print("  Logged in.")

    headers = {"Authorization": f"Bearer {token}"}
    posted = skipped = errors = 0

    with httpx.Client(headers=headers, timeout=30, follow_redirects=True) as client:
        seen_models: set = set()

        for entry in raw:
            model_name   = entry.get("model", "")
            tsl_task     = entry.get("task_tsl", "")
            dataset_key  = entry.get("dataset", "")
            metrics      = entry.get("metrics", {})
            horizon      = entry.get("horizon")      # int or None
            mask_rate    = entry.get("mask_rate")    # float or None
            rc           = entry.get("rc", 0)

            # Skip failed runs
            if rc != 0 and not metrics:
                skipped += 1
                continue

            task_name    = TASK_MAP.get(tsl_task)
            dataset_name = DATASET_NAME_MAP.get(dataset_key, dataset_key)

            if not task_name or not metrics:
                skipped += 1
                continue

            # Ensure model exists once per run
            if model_name not in seen_models:
                ensure_model(client, api_url, model_name, args.dry_run)
                seen_models.add(model_name)

            for metric_name, value in metrics.items():
                if value is None:
                    continue

                # prediction_horizon: use horizon for forecast, mask_rate×1000 for imputation
                pred_horizon = None
                if horizon is not None:
                    pred_horizon = int(horizon)
                elif mask_rate is not None:
                    pred_horizon = int(mask_rate * 1000)  # e.g. 0.25 → 250

                payload = {
                    "model_name":         model_name,
                    "dataset_name":       dataset_name,
                    "task_name":          task_name,
                    "metric_name":        metric_name,
                    "value":              round(float(value), 6),
                    "prediction_horizon": pred_horizon,
                    "lookback_window":    96,
                }

                ok = post_result(client, api_url, payload, args.dry_run, args.skip_errors)
                if ok:
                    posted += 1
                else:
                    errors += 1

    print(f"\nDone. posted={posted}, skipped={skipped}, errors={errors}")


if __name__ == "__main__":
    main()
