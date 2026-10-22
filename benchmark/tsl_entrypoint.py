"""Reviewed runtime compatibility adapters for the clean, pinned TSL checkout.

No model code or scientific settings are replaced. Keep these adapters in run
provenance and version the protocol whenever their evaluation behavior changes.
"""
import argparse
import importlib
import os
import runpy
import sys

from protocol import TSL_DIR


def read_m4_series(dataset):
    """NumPy 2 rejects upstream's implicit array of variable-length histories."""
    import numpy as np
    from data_provider.m4 import M4Dataset
    source = M4Dataset.load(training=dataset.flag == "train", dataset_file=dataset.root_path)
    selected = source.groups == dataset.seasonal_patterns
    dataset.ids = np.asarray(source.ids[selected])
    dataset.timeseries = [values[~np.isnan(values)] for values in source.values[selected]]


def acquire_device(experiment):
    """Use the worker's logical GPU without overwriting a scheduler's visibility."""
    import torch
    if not experiment.args.use_gpu or experiment.args.gpu_type != "cuda" or experiment.args.use_multi_gpu:
        raise ValueError("The benchmark worker requires one CUDA GPU")
    return torch.device("cuda:0")


def classification_criterion(experiment):
    """Keep the batch dimension when upstream validation squeezes one label."""
    from torch import nn

    class CrossEntropyLoss(nn.CrossEntropyLoss):
        def forward(self, prediction, target):
            return super().forward(prediction, target.reshape(-1))

    return CrossEntropyLoss()


def install_adapters():
    from data_provider.data_loader import Dataset_M4
    from exp.exp_basic import Exp_Basic
    from exp.exp_classification import Exp_Classification
    Dataset_M4.__read_data__ = read_m4_series
    Exp_Basic._acquire_device = acquire_device
    Exp_Classification._select_criterion = classification_criterion
    if os.environ.get("SUBMISSION_MODEL_NAME"):
        import importlib.util
        spec = importlib.util.spec_from_file_location("uploaded_submission", "/input/submission.py")
        module = importlib.util.module_from_spec(spec)
        sys.modules["uploaded_submission"] = module
        spec.loader.exec_module(module)
        original_scan = Exp_Basic._scan_models_directory

        def scan(experiment):
            return {**original_scan(experiment), os.environ["SUBMISSION_MODEL_NAME"]: "uploaded_submission"}

        Exp_Basic._scan_models_directory = scan


def check_imports(models, tasks):
    """Fail before training if any selected task/model dependency cannot import."""
    failures = []
    for module in ["data_provider.data_factory", *["exp." + {
        "long_term_forecast": "exp_long_term_forecasting",
        "short_term_forecast": "exp_short_term_forecasting",
        "imputation": "exp_imputation", "anomaly_detection": "exp_anomaly_detection",
        "classification": "exp_classification",
    }[task] for task in sorted(set(tasks))], *["models." + model for model in sorted(set(models))]]:
        try:
            importlib.import_module(module)
        except Exception as exc:
            failures.append(f"{module}: {type(exc).__name__}: {exc}")
    if failures:
        raise RuntimeError("Selected worker dependencies could not import:\n" + "\n".join(failures))


def main():
    global TSL_DIR
    if os.environ.get("SUBMISSION_TSL_DIR"):
        from pathlib import Path
        TSL_DIR = Path(os.environ["SUBMISSION_TSL_DIR"])
    sys.path.insert(0, str(TSL_DIR))
    if sys.argv[1:2] == ["--check-imports"]:
        parser = argparse.ArgumentParser()
        parser.add_argument("--check-imports", action="store_true")
        parser.add_argument("--models", nargs="+", required=True)
        parser.add_argument("--tasks", nargs="+", required=True)
        args = parser.parse_args()
        check_imports(args.models, args.tasks)
        print("Selected model and task imports verified; no training started.")
        return
    install_adapters()
    runpy.run_path(str(TSL_DIR / "run.py"), run_name="__main__")


if __name__ == "__main__":
    main()
