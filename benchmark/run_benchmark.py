#!/usr/bin/env python3
"""
benchmark/run_benchmark.py
==========================
Runs a sweep of Time-Series-Library experiments and collects all metric
values into  benchmark/results/results.json.

Run on the GPU machine from inside benchmark/:

    python run_benchmark.py --tasks long_term short_term \\
                            --models iTransformer PatchTST TimesNet \\
                            --data_root ./tsl/dataset

Results are appended to results/results.json after every run so you can
resume a crashed sweep.  Upload them with upload_results.py.
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from datetime import datetime

# ─── paths ────────────────────────────────────────────────────────────────────

BENCHMARK_DIR = Path(__file__).parent.resolve()
TSL_DIR       = BENCHMARK_DIR / "tsl"
RESULTS_FILE  = BENCHMARK_DIR / "results" / "results.json"
RESULTS_FILE.parent.mkdir(parents=True, exist_ok=True)

# ─── experiment matrix ────────────────────────────────────────────────────────

# Each entry: (task_name, tsl_task_name, data_name, data_path, root_sub, freq,
#              enc_in, horizon_or_none, extra_args_dict)
# horizon_or_none is a list of pred_len values for forecast tasks, None for others.

LONG_TERM_CONFIGS = [
    # (data, data_path, root_sub, freq, enc_in, horizons)
    ("ETTh1",    "ETTh1.csv",    "ETT-small",  "h", 7,   [96, 192, 336, 720]),
    ("ETTh2",    "ETTh2.csv",    "ETT-small",  "h", 7,   [96, 192, 336, 720]),
    ("ETTm1",    "ETTm1.csv",    "ETT-small",  "t", 7,   [96, 192, 336, 720]),
    ("ETTm2",    "ETTm2.csv",    "ETT-small",  "t", 7,   [96, 192, 336, 720]),
    ("Weather",  "weather.csv",  "weather",    "h", 21,  [96, 192, 336, 720]),
    ("Exchange", "exchange_rate.csv", "exchange_rate", "d", 8, [96, 192, 336, 720]),
    ("Traffic",  "traffic.csv",  "traffic",    "h", 862, [96, 192, 336, 720]),
    ("ILI",      "national_illness.csv", "illness", "w", 7, [24, 36, 48, 60]),
]

SHORT_TERM_CONFIGS = [
    # (seasonal_patterns,)  — data_path and freq are fixed for M4
    ("Monthly",),
    ("Yearly",),
    ("Quarterly",),
    ("Weekly",),
    ("Daily",),
    ("Hourly",),
]

IMPUTATION_CONFIGS = [
    ("ETTh1",    "ETTh1.csv",   "ETT-small",  "h", 7),
    ("ETTh2",    "ETTh2.csv",   "ETT-small",  "h", 7),
    ("ETTm1",    "ETTm1.csv",   "ETT-small",  "t", 7),
    ("ETTm2",    "ETTm2.csv",   "ETT-small",  "t", 7),
    ("Weather",  "weather.csv", "weather",    "h", 21),
]
IMPUTATION_MASK_RATES = [0.125, 0.25, 0.375, 0.5]

ANOMALY_CONFIGS = [
    # (data_name, data_path_prefix, enc_in, anomaly_ratio)
    ("SMD",   "SMD",   38,  0.5),
    ("MSL",   "MSL",   55,  1.0),
    ("SMAP",  "SMAP",  25,  1.0),
    ("SWaT",  "SWaT",  51,  1.0),
    ("PSM",   "PSM",   25,  1.0),
]

CLASSIFICATION_CONFIGS = [
    # (data_name, root_sub, num_class)
    ("EthanolConcentration", "EthanolConcentration", 4),
    ("FaceDetection",        "FaceDetection",        7),
    ("Handwriting",          "Handwriting",          26),
    ("Heartbeat",            "Heartbeat",            2),
    ("JapaneseVowels",       "JapaneseVowels",       9),
    ("PEMS-SF",              "PEMS-SF",              7),
    ("SelfRegulationSCP1",   "SelfRegulationSCP1",   2),
    ("SelfRegulationSCP2",   "SelfRegulationSCP2",   2),
    ("SpokenArabicDigits",   "SpokenArabicDigits",   10),
    ("UWaveGestureLibrary",  "UWaveGestureLibrary",  8),
]

# ─── per-model default hyperparameters ────────────────────────────────────────

MODEL_DEFAULTS = {
    "iTransformer":             {"d_model": 512, "d_ff": 512, "e_layers": 3, "n_heads": 8},
    "PatchTST":                 {"d_model": 128, "d_ff": 256, "e_layers": 3, "n_heads": 16, "patch_len": 16, "stride": 8},
    "TimesNet":                 {"d_model": 64,  "d_ff": 64,  "e_layers": 2, "top_k": 5, "num_kernels": 6},
    "TimeMixer":                {"d_model": 32,  "d_ff": 32,  "e_layers": 3, "down_sampling_layers": 3, "down_sampling_window": 2},
    "TSMixer":                  {"d_model": 64,  "d_ff": 64,  "e_layers": 2},
    "DLinear":                  {"d_model": 512, "d_ff": 2048},
    "Transformer":              {"d_model": 512, "d_ff": 2048, "e_layers": 2, "d_layers": 1, "n_heads": 8},
    "Informer":                 {"d_model": 512, "d_ff": 2048, "e_layers": 2, "d_layers": 1, "n_heads": 8},
    "Autoformer":               {"d_model": 512, "d_ff": 2048, "e_layers": 2, "d_layers": 1, "n_heads": 8},
    "FEDformer":                {"d_model": 512, "d_ff": 2048, "e_layers": 2, "d_layers": 1, "n_heads": 8},
    "Pyraformer":               {"d_model": 512, "d_ff": 2048, "e_layers": 2, "d_layers": 1, "n_heads": 8},
    "Reformer":                 {"d_model": 512, "d_ff": 2048, "e_layers": 2, "d_layers": 1, "n_heads": 8},
    "ETSformer":                {"d_model": 512, "d_ff": 2048, "e_layers": 2, "d_layers": 1, "n_heads": 8},
    "Nonstationary_Transformer":{"d_model": 512, "d_ff": 2048, "e_layers": 2, "d_layers": 1, "n_heads": 8},
    "Crossformer":              {"d_model": 256, "d_ff": 512,  "e_layers": 3},
    "PAttn":                    {"d_model": 512, "d_ff": 2048, "e_layers": 2},
    "LightTS":                  {"d_model": 512, "d_ff": 2048},
    "MICN":                     {"d_model": 512, "d_ff": 2048, "e_layers": 2},
    "SCINet":                   {"d_model": 512, "d_ff": 2048},
    "FiLM":                     {"d_model": 512, "d_ff": 2048},
    "FreTS":                    {"d_model": 512, "d_ff": 2048},
    "Koopa":                    {"d_model": 512, "d_ff": 2048},
    "TiDE":                     {"d_model": 512, "d_ff": 2048, "e_layers": 2},
    "SegRNN":                   {"d_model": 512},
    "MSGNet":                   {"d_model": 512, "d_ff": 2048, "e_layers": 2},
    "WPMixer":                  {"d_model": 64,  "d_ff": 64},
    "MultiPatchFormer":         {"d_model": 128, "d_ff": 256,  "e_layers": 2},
    "TimeFilter":               {"d_model": 512, "d_ff": 2048},
    "TimeXer":                  {"d_model": 512, "d_ff": 2048, "e_layers": 2, "n_heads": 8},
    "Mamba":                    {"d_model": 128, "d_ff": 128,  "e_layers": 2, "expand": 2, "d_conv": 4},
    "MambaSingleLayer":         {"d_model": 128, "d_ff": 128,  "expand": 2, "d_conv": 4},
}

# Tasks the leaderboard uses (maps TSL task_name → your DB task_name)
LEADERBOARD_TASK_MAP = {
    "long_term_forecast":  "long_term_forecasting",
    "short_term_forecast": "short_term_forecasting",
    "imputation":          "imputation",
    "anomaly_detection":   "anomaly_detection",
    "classification":      "classification",
}

# ─── result parsing ───────────────────────────────────────────────────────────

def parse_tsl_log(log_text: str, task: str) -> dict:
    """Extract metric values from TSL stdout."""
    metrics = {}
    if task in ("long_term_forecast", "short_term_forecast", "imputation"):
        m = re.search(r"mse:([\d.]+),\s*mae:([\d.]+)", log_text)
        if m:
            metrics["MSE"] = float(m.group(1))
            metrics["MAE"] = float(m.group(2))
        # short_term also has SMAPE, MASE, OWA in a separate line
        m2 = re.search(r"smape:([\d.]+),\s*mase:([\d.]+),\s*owa:([\d.]+)", log_text, re.IGNORECASE)
        if m2:
            metrics["SMAPE"] = float(m2.group(1))
            metrics["MASE"]  = float(m2.group(2))
            metrics["OWA"]   = float(m2.group(3))
    elif task == "anomaly_detection":
        m = re.search(r"f_score:([\d.]+)", log_text)
        if m:
            metrics["F1"] = float(m.group(1)) * 100  # TSL outputs 0-1 fraction
        m2 = re.search(r"precision:([\d.]+)", log_text)
        if m2:
            metrics["Precision"] = float(m2.group(1)) * 100
        m3 = re.search(r"recall:([\d.]+)", log_text)
        if m3:
            metrics["Recall"] = float(m3.group(1)) * 100
    elif task == "classification":
        m = re.search(r"accuracy:([\d.]+)", log_text)
        if m:
            metrics["Accuracy"] = float(m.group(1)) * 100  # TSL outputs 0-1 fraction
    return metrics


# ─── runner ───────────────────────────────────────────────────────────────────

def load_results() -> list:
    if RESULTS_FILE.exists():
        return json.loads(RESULTS_FILE.read_text())
    return []


def save_results(results: list) -> None:
    RESULTS_FILE.write_text(json.dumps(results, indent=2))


def already_ran(results: list, key: dict) -> bool:
    for r in results:
        if all(r.get(k) == v for k, v in key.items()):
            return True
    return False


def run_tsl(args_list: list, model: str) -> tuple[int, str]:
    """Invoke TSL run.py and return (returncode, combined stdout+stderr)."""
    cmd = [sys.executable, str(TSL_DIR / "run.py")] + args_list
    print(f"\n>>> {' '.join(cmd[:8])} ...")
    result = subprocess.run(
        cmd,
        cwd=str(TSL_DIR),
        capture_output=True,
        text=True,
    )
    output = result.stdout + "\n" + result.stderr
    if result.returncode != 0:
        print(f"[WARN] {model} exited with code {result.returncode}")
        print(output[-2000:])  # last 2k chars
    else:
        print(f"[OK]  {model}")
    return result.returncode, output


def model_args(model: str) -> list:
    """Return flat CLI args for model-specific defaults."""
    defaults = MODEL_DEFAULTS.get(model, {})
    out = []
    for k, v in defaults.items():
        out += [f"--{k}", str(v)]
    return out


# ─── task runners ─────────────────────────────────────────────────────────────

def run_long_term(models, data_root, results):
    for model in models:
        for (data, data_path, root_sub, freq, enc_in, horizons) in LONG_TERM_CONFIGS:
            for horizon in horizons:
                key = {"model": model, "task_tsl": "long_term_forecast",
                       "dataset": data, "horizon": horizon}
                if already_ran(results, key):
                    print(f"[SKIP] {model}/{data}/h={horizon}")
                    continue
                args = [
                    "--task_name", "long_term_forecast",
                    "--is_training", "1",
                    "--model_id", f"{data}_{horizon}",
                    "--model", model,
                    "--data", data,
                    "--root_path", str(Path(data_root) / root_sub),
                    "--data_path", data_path,
                    "--features", "M",
                    "--freq", freq,
                    "--seq_len", "96",
                    "--label_len", "48",
                    "--pred_len", str(horizon),
                    "--enc_in", str(enc_in),
                    "--dec_in", str(enc_in),
                    "--c_out", str(enc_in),
                    "--batch_size", "32",
                    "--train_epochs", "10",
                    "--patience", "3",
                    "--itr", "1",
                ] + model_args(model)
                rc, log = run_tsl(args, model)
                metrics = parse_tsl_log(log, "long_term_forecast")
                entry = {**key, "metrics": metrics, "rc": rc,
                         "ts": datetime.utcnow().isoformat()}
                results.append(entry)
                save_results(results)


def run_short_term(models, data_root, results):
    for model in models:
        for (seasonal,) in SHORT_TERM_CONFIGS:
            key = {"model": model, "task_tsl": "short_term_forecast",
                   "dataset": f"M4-{seasonal}"}
            if already_ran(results, key):
                print(f"[SKIP] {model}/M4-{seasonal}")
                continue
            args = [
                "--task_name", "short_term_forecast",
                "--is_training", "1",
                "--model_id", f"M4_{seasonal}",
                "--model", model,
                "--data", "m4",
                "--root_path", str(Path(data_root) / "m4"),
                "--data_path", "m4_data",
                "--seasonal_patterns", seasonal,
                "--features", "M",
                "--batch_size", "32",
                "--train_epochs", "10",
                "--patience", "3",
                "--itr", "1",
            ] + model_args(model)
            rc, log = run_tsl(args, model)
            metrics = parse_tsl_log(log, "short_term_forecast")
            entry = {**key, "metrics": metrics, "rc": rc,
                     "ts": datetime.utcnow().isoformat()}
            results.append(entry)
            save_results(results)


def run_imputation(models, data_root, results):
    for model in models:
        for (data, data_path, root_sub, freq, enc_in) in IMPUTATION_CONFIGS:
            for mask_rate in IMPUTATION_MASK_RATES:
                key = {"model": model, "task_tsl": "imputation",
                       "dataset": data, "mask_rate": mask_rate}
                if already_ran(results, key):
                    print(f"[SKIP] {model}/{data}/mask={mask_rate}")
                    continue
                args = [
                    "--task_name", "imputation",
                    "--is_training", "1",
                    "--model_id", f"{data}_mask{mask_rate}",
                    "--model", model,
                    "--data", data,
                    "--root_path", str(Path(data_root) / root_sub),
                    "--data_path", data_path,
                    "--features", "M",
                    "--freq", freq,
                    "--seq_len", "96",
                    "--label_len", "0",
                    "--pred_len", "0",
                    "--mask_rate", str(mask_rate),
                    "--enc_in", str(enc_in),
                    "--dec_in", str(enc_in),
                    "--c_out", str(enc_in),
                    "--batch_size", "32",
                    "--train_epochs", "10",
                    "--patience", "3",
                    "--itr", "1",
                ] + model_args(model)
                rc, log = run_tsl(args, model)
                metrics = parse_tsl_log(log, "imputation")
                entry = {**key, "metrics": metrics, "rc": rc,
                         "ts": datetime.utcnow().isoformat()}
                results.append(entry)
                save_results(results)


def run_anomaly(models, data_root, results):
    for model in models:
        for (data, data_prefix, enc_in, anomaly_ratio) in ANOMALY_CONFIGS:
            key = {"model": model, "task_tsl": "anomaly_detection", "dataset": data}
            if already_ran(results, key):
                print(f"[SKIP] {model}/{data}")
                continue
            args = [
                "--task_name", "anomaly_detection",
                "--is_training", "1",
                "--model_id", data,
                "--model", model,
                "--data", "UEA",
                "--root_path", str(Path(data_root) / data_prefix),
                "--data_path", data_prefix,
                "--features", "M",
                "--seq_len", "100",
                "--label_len", "0",
                "--pred_len", "0",
                "--anomaly_ratio", str(anomaly_ratio),
                "--enc_in", str(enc_in),
                "--dec_in", str(enc_in),
                "--c_out", str(enc_in),
                "--batch_size", "32",
                "--train_epochs", "10",
                "--patience", "3",
                "--itr", "1",
            ] + model_args(model)
            rc, log = run_tsl(args, model)
            metrics = parse_tsl_log(log, "anomaly_detection")
            entry = {**key, "metrics": metrics, "rc": rc,
                     "ts": datetime.utcnow().isoformat()}
            results.append(entry)
            save_results(results)


def run_classification(models, data_root, results):
    for model in models:
        for (data, root_sub, num_class) in CLASSIFICATION_CONFIGS:
            key = {"model": model, "task_tsl": "classification", "dataset": data}
            if already_ran(results, key):
                print(f"[SKIP] {model}/{data}")
                continue
            args = [
                "--task_name", "classification",
                "--is_training", "1",
                "--model_id", data,
                "--model", model,
                "--data", "UEA",
                "--root_path", str(Path(data_root) / root_sub),
                "--data_path", root_sub,
                "--features", "M",
                "--seq_len", "96",
                "--label_len", "0",
                "--pred_len", "0",
                "--num_class", str(num_class),
                "--batch_size", "32",
                "--train_epochs", "30",
                "--patience", "5",
                "--itr", "1",
            ] + model_args(model)
            rc, log = run_tsl(args, model)
            metrics = parse_tsl_log(log, "classification")
            entry = {**key, "metrics": metrics, "rc": rc,
                     "ts": datetime.utcnow().isoformat()}
            results.append(entry)
            save_results(results)


# ─── CLI ─────────────────────────────────────────────────────────────────────

ALL_TASKS = ["long_term", "short_term", "imputation", "anomaly_detection", "classification"]

ALL_MODELS = list(MODEL_DEFAULTS.keys())

def main():
    parser = argparse.ArgumentParser(description="Run TSL benchmark sweep")
    parser.add_argument("--tasks",    nargs="+", default=ALL_TASKS,
                        choices=ALL_TASKS,
                        help="Which tasks to run")
    parser.add_argument("--models",   nargs="+", default=ALL_MODELS,
                        help="Which models to run (exact TSL model names)")
    parser.add_argument("--data_root", default=str(TSL_DIR / "dataset"),
                        help="Root folder containing all benchmark datasets")
    args = parser.parse_args()

    print(f"TSL dir:   {TSL_DIR}")
    print(f"Data root: {args.data_root}")
    print(f"Models:    {args.models}")
    print(f"Tasks:     {args.tasks}")

    if not TSL_DIR.exists():
        print("ERROR: benchmark/tsl/ submodule not found.")
        print("Run:  git submodule update --init --recursive")
        sys.exit(1)

    results = load_results()
    print(f"Resuming from {len(results)} existing result(s).\n")

    if "long_term"        in args.tasks: run_long_term(args.models, args.data_root, results)
    if "short_term"       in args.tasks: run_short_term(args.models, args.data_root, results)
    if "imputation"       in args.tasks: run_imputation(args.models, args.data_root, results)
    if "anomaly_detection"in args.tasks: run_anomaly(args.models, args.data_root, results)
    if "classification"   in args.tasks: run_classification(args.models, args.data_root, results)

    print(f"\nDone. {len(results)} result entries saved to {RESULTS_FILE}")


if __name__ == "__main__":
    main()
