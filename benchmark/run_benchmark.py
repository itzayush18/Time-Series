#!/usr/bin/env python3
"""Run pinned upstream experiments; --plan requires no GPU, API or dataset download."""
import argparse
import importlib.metadata
import json
import math
import os
import platform
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from protocol import (ALL_TASKS, BENCHMARK_DIR, REQUIRED_METRICS, TSL_DIR, build_plan,
                      coverage_summary, digest, load_protocol, required_files, set_arg, sha256_file)
RESULTS_FILE = BENCHMARK_DIR / "results" / "results.json"
ENTRYPOINT = BENCHMARK_DIR / "tsl_entrypoint.py"
NUMBER = r"[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?"


def parse_tsl_log(log_text, task):
    # Never promote validation output or an earlier finite metric after a final NaN.
    if ">>>>>>>testing" not in log_text:
        return {}
    test_log = log_text.rsplit(">>>>>>>testing", 1)[-1]
    names = {"MSE": "mse", "MAE": "mae"} if task in {"long_term_forecast", "imputation"} else (
        {"Accuracy": "accuracy"} if task == "classification" else
        {"F1": "F-score", "Precision": "Precision", "Recall": "Recall"}
    )
    metrics = {}
    for name, printed in names.items():
        matches = re.findall(r"(?<![\w])" + re.escape(printed) + r"\s*:\s*(" + NUMBER + r"|[-+]?(?:nan|inf(?:inity)?))(?=\s|,|$)", test_log, re.IGNORECASE)
        if matches:
            value = float(matches[-1])
            if math.isfinite(value):
                metrics[name] = value
    return metrics


def valid_metrics(metrics, task):
    if task not in REQUIRED_METRICS or not isinstance(metrics, dict):
        return False
    required = REQUIRED_METRICS[task]
    if set(metrics) != required:
        return False
    for name, value in metrics.items():
        if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0:
            return False
        if name in {"Accuracy", "F1", "Precision", "Recall"} and value > 1:
            return False
    return True


def worker_hashes():
    return {path.name: sha256_file(path) for path in sorted(BENCHMARK_DIR.glob("*.py"))}


def experiment_identity(exp, protocol, manifest, environment):
    return {"protocol": protocol, "config": exp["config"], "script_sha256": exp["script_sha256"],
            "dataset_files": manifest, "environment": environment}


def child_environment():
    return {**os.environ, "HF_HUB_OFFLINE": "1", "HF_DATASETS_OFFLINE": "1", "PYTHONUNBUFFERED": "1"}


def reusable_result(entry, exp, identity):
    provenance = entry.get("provenance")
    if not isinstance(provenance, dict) or any(provenance.get(key) != value for key, value in identity.items()):
        return False
    task, config = exp["task_tsl"], exp["config"]
    expected = {"model": exp["model"], "dataset": exp["dataset"], "task_tsl": task,
                "lookback_window": config["seq_len"] if task in {"long_term_forecast", "short_term_forecast", "imputation"} else None,
                "horizon": config["pred_len"] if task in {"long_term_forecast", "short_term_forecast"} else None,
                "mask_rate": config["mask_rate"] if task == "imputation" else None}
    return (entry.get("run_id") == digest(identity) and entry.get("status") == "succeeded" and entry.get("rc") == 0
            and all(entry.get(key) == value for key, value in expected.items())
            and valid_metrics(entry.get("metrics"), task))


def save_results(results, path=RESULTS_FILE):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(results, indent=2, allow_nan=False), encoding="utf-8")
    temp.replace(path)


def m4_metrics(forecast_path, data_dir, seasonal):
    """Score each subset directly; upstream summaries merge Weekly/Daily/Hourly into Others."""
    import numpy as np
    import pandas as pd
    sys.path.insert(0, str(TSL_DIR))
    from data_provider.m4 import M4Dataset
    train = M4Dataset.load(training=True, dataset_file=str(data_dir))
    test = M4Dataset.load(training=False, dataset_file=str(data_dir))
    selected = test.groups == seasonal
    ids = test.ids[selected]
    predictions = pd.read_csv(forecast_path).to_numpy(dtype=float)
    truth = []
    for index in np.flatnonzero(selected):
        series = np.asarray(test.values[index], dtype=float)
        truth.append(series[~np.isnan(series)])
    histories = {str(i): np.asarray(v, dtype=float)[~np.isnan(v)] for i, v in zip(train.ids, train.values)}
    baseline = pd.read_csv(data_dir / "submission-Naive2.csv").set_index("id")
    if not len(ids) or len(predictions) != len(ids) or not np.isfinite(predictions).all():
        raise ValueError("M4 forecast count or finite-value validation failed")
    frequency = int(train.frequencies[train.groups == seasonal][0])
    model_smape, model_mase, naive_smape, naive_mase = [], [], [], []
    for identifier, prediction, target in zip(ids, predictions, truth):
        history = histories[str(identifier)]
        naive = baseline.loc[identifier].to_numpy(dtype=float)[:len(target)]
        if len(prediction) != len(target) or len(naive) != len(target) or not np.isfinite(naive).all() or not np.isfinite(target).all():
            raise ValueError("M4 forecast horizon or baseline validation failed")
        scale = np.mean(np.abs(history[frequency:] - history[:-frequency]))
        if not math.isfinite(float(scale)) or scale <= 0:
            raise ValueError("M4 MASE denominator is invalid")
        for pred, smapes, mases in ((prediction, model_smape, model_mase), (naive, naive_smape, naive_mase)):
            denom = np.abs(pred) + np.abs(target)
            denom[denom == 0] = 1
            smapes.append(float(np.mean(200 * np.abs(pred - target) / denom)))
            mases.append(float(np.mean(np.abs(pred - target)) / scale))
    smape, mase = float(np.mean(model_smape)), float(np.mean(model_mase))
    b_smape, b_mase = float(np.mean(naive_smape)), float(np.mean(naive_mase))
    if b_smape <= 0 or b_mase <= 0:
        raise ValueError("M4 OWA baseline denominator is invalid")
    return {"SMAPE": smape, "MASE": mase, "OWA": 0.5 * (smape / b_smape + mase / b_mase)}


def run_experiment(exp, protocol, data_root, output_dir, manifest, environment):
    config = exp["config"]
    identity = experiment_identity(exp, protocol, manifest, environment)
    run_id = digest(identity)
    artifact_dir = output_dir / "runs" / run_id
    artifact_dir.mkdir(parents=True, exist_ok=True)
    args = set_arg(exp["args"], "root_path", Path(data_root).resolve() / exp["data_subdir"])
    # UEAloader uses model_id as the *_TRAIN.ts / *_TEST.ts filename stem.
    # Checkpoints are already isolated by run_id, so classification keeps its name.
    model_id = exp["dataset"] if exp["task_tsl"] == "classification" else "bench_" + run_id[:16]
    args = set_arg(args, "model_id", model_id)
    args = set_arg(args, "checkpoints", artifact_dir / "checkpoints")
    args = set_arg(args, "gpu", 0)
    command = [sys.executable, "-u", str(ENTRYPOINT), *args]
    provenance = {**identity, "script": exp["script"], "command": command, "training_seed": protocol["training_seed"]}
    (artifact_dir / "provenance.json").write_text(json.dumps(provenance, indent=2), encoding="utf-8")
    entry = {"run_id": run_id, "model": exp["model"], "task_tsl": exp["task_tsl"], "dataset": exp["dataset"],
             "lookback_window": config["seq_len"] if exp["task_tsl"] in {"long_term_forecast", "short_term_forecast", "imputation"} else None,
             "horizon": config["pred_len"] if exp["task_tsl"] in {"long_term_forecast", "short_term_forecast"} else None,
             "mask_rate": config["mask_rate"] if exp["task_tsl"] == "imputation" else None,
             "provenance": provenance, "metrics": {}, "rc": None, "status": "running",
             "ts": datetime.now(timezone.utc).isoformat(), "log_path": str(artifact_dir / "run.log")}
    forecast = None
    if exp["task_tsl"] == "short_term_forecast":
        m4_directory = TSL_DIR / "m4_results" / exp["model"]
        # Preserve previous outputs outside TSL's shared summary directory. This run
        # must never combine its forecasts with another configuration's seasons.
        if m4_directory.exists():
            backup = artifact_dir / f"previous_m4_results_{time.time_ns()}"
            shutil.move(str(m4_directory), str(backup))
        forecast = m4_directory / (config["seasonal_patterns"] + "_forecast.csv")
    started = time.monotonic()
    try:
        with (artifact_dir / "run.log").open("w", encoding="utf-8") as log:
            with subprocess.Popen(command, cwd=TSL_DIR, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                  text=True, encoding="utf-8", errors="replace", env=child_environment()) as proc:
                try:
                    for line in proc.stdout:
                        log.write(line)
                        log.flush()
                        print(line, end="", flush=True)
                    entry["rc"] = proc.wait()
                except BaseException:
                    proc.terminate()
                    proc.wait()
                    raise
    except OSError as exc:
        entry.update(status="failed", error=str(exc), duration_seconds=round(time.monotonic() - started, 3))
        return entry
    entry["duration_seconds"] = round(time.monotonic() - started, 3)
    if entry["rc"] == 0:
        try:
            if forecast is not None:
                if not forecast.is_file():
                    raise ValueError("TSL did not produce a new M4 forecast")
                archived = artifact_dir / "forecast.csv"
                shutil.copy2(forecast, archived)
                entry["metrics"] = m4_metrics(archived, Path(data_root).resolve() / exp["data_subdir"], config["seasonal_patterns"])
            else:
                entry["metrics"] = parse_tsl_log((artifact_dir / "run.log").read_text(encoding="utf-8"), exp["task_tsl"])
            if not valid_metrics(entry["metrics"], exp["task_tsl"]):
                raise ValueError("Expected finite test metrics were not found")
            entry["status"] = "succeeded"
        except Exception as exc:
            entry["status"], entry["error"] = "invalid_metrics", str(exc)
    else:
        entry["status"] = "failed"
    return entry


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tasks", nargs="+", choices=ALL_TASKS, default=ALL_TASKS)
    parser.add_argument("--models", nargs="+", default=None)
    parser.add_argument("--datasets", nargs="+", default=None)
    parser.add_argument("--lookback", type=int, default=None, help="Restrict to one lookback cohort")
    parser.add_argument("--data_root", default=str(TSL_DIR / "dataset"))
    parser.add_argument("--results_file", default=str(RESULTS_FILE))
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--verify", action="store_true", help="Check dataset files, CUDA and selected model/task imports without training")
    mode.add_argument("--verify-data", action="store_true", help="Check and hash local dataset files without CUDA or training libraries")
    mode.add_argument("--plan", action="store_true", help="Print coverage without training or writing files")
    args = parser.parse_args()
    try:
        protocol = load_protocol()
        plan, blocked = build_plan(args.tasks, args.models, args.datasets, args.lookback)
    except (ValueError, subprocess.CalledProcessError) as exc:
        parser.error(str(exc))
    summary = coverage_summary(plan)
    print(json.dumps({"protocol": protocol, **summary,
                      "models_without_planned_experiments": sorted((set(args.models) if args.models else {p.stem for p in (TSL_DIR / "models").glob("*.py") if p.stem != "__init__"}) - {e['model'] for e in plan}),
                      "blocked_scripts": blocked}, indent=2))
    if not plan:
        parser.error("No upstream experiments match the selection")
    if args.plan:
        return
    # Refuse partial datasets before any training; upstream otherwise silently downloads replacements.
    manifests = {}
    for exp in plan:
        paths = required_files(exp, args.data_root)
        missing = [str(p) for p in paths if not p.is_file() or p.stat().st_size == 0]
        if missing:
            parser.error("Missing dataset files (download from R2 first): " + ", ".join(missing))
        for path in paths:
            key = path.relative_to(Path(args.data_root).resolve()).as_posix()
            if key not in manifests:
                manifests[key] = {"path": key, "size": path.stat().st_size, "sha256": sha256_file(path)}
    if args.verify_data:
        print(f"Verified {len(manifests)} nonempty dataset files and SHA-256 hashes; no experiments started.")
        return
    try:
        import torch
    except ImportError:
        parser.error("Install the GPU worker's CUDA-compatible PyTorch build; --plan and --verify-data work without it.")
    if not torch.cuda.is_available():
        parser.error("A CUDA GPU is required for this benchmark protocol. --plan works without one.")
    try:
        torch.empty(1, device="cuda:0")
        subprocess.run([sys.executable, "-u", str(ENTRYPOINT), "--check-imports",
                        "--models", *summary["models"], "--tasks", *summary["task_coverage"]],
                       cwd=TSL_DIR, env=child_environment(), check=True)
    except (RuntimeError, OSError, subprocess.CalledProcessError) as exc:
        parser.error(f"Worker preflight failed; no training started: {exc}")
    environment = {"python": platform.python_version(), "platform": platform.platform(),
                   "gpu": torch.cuda.get_device_name(0), "cuda": torch.version.cuda,
                   "worker_sha256": worker_hashes(),
                   "cuda_visible_devices": os.environ.get("CUDA_VISIBLE_DEVICES"),
                   "packages": {d.metadata['Name']: d.version for d in importlib.metadata.distributions() if d.metadata.get('Name')}}
    if args.verify:
        print("Dataset files, CUDA and selected model/task imports verified; no experiments started.")
        return
    results_file = Path(args.results_file).resolve()
    results_file.parent.mkdir(parents=True, exist_ok=True)
    lock = TSL_DIR / ".benchmark-worker.lock"
    try:
        lock_fd = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        parser.error(f"Worker lock exists: {lock}. Check for a running worker before removing a stale lock.")
    os.close(lock_fd)
    failures = 0
    try:
        results = json.loads(results_file.read_text(encoding="utf-8")) if results_file.exists() else []
        if not isinstance(results, list) or not all(isinstance(row, dict) for row in results):
            parser.error("Results file must contain a JSON array of run objects")
        for exp in plan:
            files = [manifests[p.relative_to(Path(args.data_root).resolve()).as_posix()] for p in required_files(exp, args.data_root)]
            identity = experiment_identity(exp, protocol, files, environment)
            run_id = digest(identity)
            old = next((r for r in results if r.get("run_id") == run_id), None)
            if old and reusable_result(old, exp, identity):
                print(f"[SKIP] {exp['model']}/{exp['dataset']} {run_id[:12]}")
                continue
            print(f"[RUN] {exp['model']}/{exp['dataset']} ({exp['script']})")
            entry = run_experiment(exp, protocol, args.data_root, results_file.parent, files, environment)
            if old:
                results[results.index(old)] = entry
            else:
                results.append(entry)
            save_results(results, results_file)
            failures += entry["status"] != "succeeded"
    finally:
        lock.unlink(missing_ok=True)
    print(f"Completed {len(plan)} planned experiments; failures={failures}. Results: {results_file}")
    if failures:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
