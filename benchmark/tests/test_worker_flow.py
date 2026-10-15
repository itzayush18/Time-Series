"""Worker boundary regressions: real plans and loaders, simulated training only."""
import ast
import io
import json
import os
import subprocess
import sys
import types
from pathlib import Path

import numpy as np
import pytest

import protocol
import run_benchmark as worker
import tsl_entrypoint
from upload_results import entry_payloads


@pytest.mark.parametrize("task,text,metric", [
    ("long_term_forecast", "mse:0.2, mae:0.1\nmse:nan, mae:inf", "MSE"),
    ("imputation", "mse:0.2, mae:0.1\nmse:infinity, mae:0.1", "MSE"),
    ("classification", "accuracy:0.8\naccuracy:nan", "Accuracy"),
    ("anomaly_detection", "F-score:0.8\nF-score:-inf", "F1"),
])
def test_invalid_final_metrics_cannot_reuse_previous_values(task, text, metric):
    assert worker.parse_tsl_log(text, task) == {}
    result = worker.parse_tsl_log(">>>>>>>testing\n" + text, task)
    assert metric not in result
    assert not worker.valid_metrics(result, task)


@pytest.mark.parametrize("metrics", [None, [], True, {"Accuracy": True}, {"Accuracy": float("inf")}])
def test_malformed_metrics_are_rejected(metrics):
    assert not worker.valid_metrics(metrics, "classification")


def uea_methods():
    """Exercise the pinned loader's filename logic without importing torch/sktime."""
    source = ast.parse((protocol.TSL_DIR / "data_provider/data_loader.py").read_text(encoding="utf-8"))
    cls = next(node for node in source.body if isinstance(node, ast.ClassDef) and node.name == "UEAloader")
    methods = [node for node in cls.body if isinstance(node, ast.FunctionDef) and node.name in {"load_all", "_resolve_ts_path"}]
    namespace = {"os": os, "HUGGINGFACE_REPO": "offline"}
    def no_download(*args, **kwargs):
        raise AssertionError("A correctly named local dataset must not trigger a download")
    namespace["hf_hub_download"] = no_download
    exec(compile(ast.Module(body=methods, type_ignores=[]), "pinned_uea_paths", "exec"), namespace)
    return namespace


def test_every_classification_recipe_matches_pinned_loader_files(tmp_path, monkeypatch):
    methods = uea_methods()
    plan, _ = protocol.build_plan(["classification"])
    assert len(plan) == 150
    commands = []
    class Process:
        def __init__(self, command, **kwargs):
            commands.append(command)
            args = command[3:]
            dataset = args[args.index("--model_id") + 1]
            root = args[args.index("--root_path") + 1]
            loader = types.SimpleNamespace(args=types.SimpleNamespace(model_id=dataset), load_single=lambda path: (path, None))
            loader._resolve_ts_path = types.MethodType(methods["_resolve_ts_path"], loader)
            for split in ("TRAIN", "TEST"):
                actual, _ = methods["load_all"](loader, root, flag=split)
                assert Path(actual) == Path(root) / (dataset + "_" + split + ".ts")
            self.stdout = io.StringIO(">>>>>>>testing\naccuracy:0.75\n")
        def __enter__(self):
            return self
        def __exit__(self, *args):
            return False
        def wait(self):
            return 0
    monkeypatch.setattr(worker.subprocess, "Popen", Process)
    for exp in plan:
        root = tmp_path / "datasets" / exp["data_subdir"]
        root.mkdir(parents=True, exist_ok=True)
        for split in ("TRAIN", "TEST"):
            (root / (exp["dataset"] + "_" + split + ".ts")).write_text("fixture", encoding="utf-8")
        result = worker.run_experiment(exp, {"training_seed": 2021}, tmp_path / "datasets", tmp_path / "outputs", [], {})
        assert result["status"] == "succeeded"
        assert entry_payloads(result)[0]["value"] == .75
    assert len({c[c.index("--checkpoints") + 1] for c in commands}) == len(plan)


def test_m4_adapter_preserves_variable_length_histories(tmp_path, monkeypatch):
    source = types.SimpleNamespace(groups=np.array(["Yearly", "Yearly", "Monthly"]),
                                   ids=np.array(["Y1", "Y2", "M1"]),
                                   values=np.array([np.array([1., 2., np.nan]), np.array([3., 4., 5., 6.]), np.array([7.])], dtype=object))
    calls = []
    def load(**kwargs):
        calls.append(kwargs)
        return source
    monkeypatch.setitem(sys.modules, "data_provider", types.ModuleType("data_provider"))
    module = types.ModuleType("data_provider.m4")
    module.M4Dataset = types.SimpleNamespace(load=load)
    monkeypatch.setitem(sys.modules, "data_provider.m4", module)
    data = types.SimpleNamespace(flag="train", root_path=str(tmp_path), seasonal_patterns="Yearly")
    tsl_entrypoint.read_m4_series(data)
    assert [len(values) for values in data.timeseries] == [2, 4]
    assert list(data.ids) == ["Y1", "Y2"]
    assert calls == [{"training": True, "dataset_file": str(tmp_path)}]


def test_scheduler_gpu_visibility_is_preserved(monkeypatch):
    monkeypatch.setenv("CUDA_VISIBLE_DEVICES", "4,7")
    monkeypatch.setitem(sys.modules, "torch", types.SimpleNamespace(device=lambda name: name))
    args = types.SimpleNamespace(use_gpu=True, gpu_type="cuda", use_multi_gpu=False)
    assert tsl_entrypoint.acquire_device(types.SimpleNamespace(args=args)) == "cuda:0"
    assert os.environ["CUDA_VISIBLE_DEVICES"] == "4,7"


def test_preflight_reports_all_missing_selected_imports(monkeypatch):
    def import_module(name):
        if name.startswith("models."):
            raise ImportError("missing optional dependency")
    monkeypatch.setattr(tsl_entrypoint.importlib, "import_module", import_module)
    with pytest.raises(RuntimeError, match="models.Mamba") as error:
        tsl_entrypoint.check_imports(["Mamba", "TimesNet"], ["classification"])
    assert "models.TimesNet" in str(error.value)


def test_singleton_validation_label_keeps_batch_dimension(monkeypatch):
    # A tiny loss double verifies the scalar-to-vector boundary without torch.
    class Loss:
        def forward(self, prediction, target):
            assert target.shape == (1,)
            return target[0]
    monkeypatch.setitem(sys.modules, "torch", types.SimpleNamespace(nn=types.SimpleNamespace(CrossEntropyLoss=Loss)))
    assert tsl_entrypoint.classification_criterion(None).forward(None, np.array(3)) == 3


@pytest.fixture
def cli_worker(tmp_path, monkeypatch):
    exp = protocol.build_plan(["long_term"], ["TimesNet"], ["ETTh1"])[0][0]
    root = tmp_path / "datasets"
    target = protocol.required_files(exp, root)[0]
    target.parent.mkdir(parents=True)
    target.write_bytes(b"dataset fixture")
    tsl = tmp_path / "tsl"
    tsl.mkdir()
    output = tmp_path / "output/results.json"
    monkeypatch.setattr(worker, "TSL_DIR", tsl)
    monkeypatch.setattr(worker, "load_protocol", lambda: {"name": "fixture", "training_seed": 2021})
    monkeypatch.setattr(worker, "build_plan", lambda *args: ([exp], []))
    monkeypatch.setattr(worker.importlib.metadata, "distributions", lambda: [])
    monkeypatch.setitem(sys.modules, "torch", types.SimpleNamespace(cuda=types.SimpleNamespace(
        is_available=lambda: True, get_device_name=lambda index: "fixture GPU"),
        version=types.SimpleNamespace(cuda="fixture"), empty=lambda *args, **kwargs: None))
    monkeypatch.setattr(worker.subprocess, "run", lambda *args, **kwargs: None)
    monkeypatch.setattr(sys, "argv", ["run_benchmark.py", "--data_root", str(root), "--results_file", str(output)])
    return output, tsl


def test_resume_retries_failed_runs_and_skips_identical_success(cli_worker, monkeypatch):
    output, tsl = cli_worker
    calls = []
    class Process:
        def __init__(self, command, **kwargs):
            calls.append(command)
            self.stdout = io.StringIO(">>>>>>>testing\nmse:0.2, mae:0.1\n")
        def __enter__(self):
            return self
        def __exit__(self, *args):
            return False
        def wait(self):
            return 1 if len(calls) == 1 else 0
    monkeypatch.setattr(worker.subprocess, "Popen", Process)
    with pytest.raises(SystemExit, match="1"):
        worker.main()
    assert not (tsl / ".benchmark-worker.lock").exists()
    worker.main()
    worker.main()
    assert len(calls) == 2
    saved = json.loads(output.read_text(encoding="utf-8"))
    assert len(saved) == 1
    assert saved[0]["status"] == "succeeded"
    assert "tsl_entrypoint.py" in saved[0]["provenance"]["environment"]["worker_sha256"]
    assert len(entry_payloads(saved[0])) == 2
    assert not (tsl / ".benchmark-worker.lock").exists()


def test_changed_worker_source_invalidates_resume_identity():
    exp = protocol.build_plan(["long_term"], ["TimesNet"], ["ETTh1"])[0][0]
    first = worker.experiment_identity(exp, {}, [], {"worker_sha256": {"tsl_entrypoint.py": "a" * 64}})
    second = worker.experiment_identity(exp, {}, [], {"worker_sha256": {"tsl_entrypoint.py": "b" * 64}})
    assert protocol.digest(first) != protocol.digest(second)


@pytest.mark.parametrize("task,log,metrics", [
    ("long_term", "mse:0.2, mae:0.1", {"MSE": .2, "MAE": .1}),
    ("imputation", "mse:0.3, mae:0.2", {"MSE": .3, "MAE": .2}),
    ("anomaly_detection", "F-score:0.8, Precision:0.75, Recall:0.9", {"F1": .8, "Precision": .75, "Recall": .9}),
])
def test_completed_task_logs_produce_uploadable_payloads(task, log, metrics, tmp_path, monkeypatch):
    exp = protocol.build_plan([task], ["TimesNet"])[0][0]
    class Process:
        def __init__(self, command, **kwargs):
            self.stdout = io.StringIO(">>>>>>>testing\n" + log + "\n")
        def __enter__(self):
            return self
        def __exit__(self, *args):
            return False
        def wait(self):
            return 0
    monkeypatch.setattr(worker.subprocess, "Popen", Process)
    entry = worker.run_experiment(exp, {"training_seed": 2021}, tmp_path, tmp_path / "out", [], {})
    assert entry["metrics"] == metrics
    assert {row["metric_name"]: row["value"] for row in entry_payloads(entry)} == metrics
    identity = worker.experiment_identity(exp, {"training_seed": 2021}, [], {})
    assert worker.reusable_result(entry, exp, identity)
    entry["provenance"]["script_sha256"] = "changed"
    assert not worker.reusable_result(entry, exp, identity)


def test_m4_requires_a_new_forecast_instead_of_reusing_stale_output(tmp_path, monkeypatch):
    exp = protocol.build_plan(["short_term"], ["TimesNet"], ["M4-Monthly"])[0][0]
    tsl = tmp_path / "tsl"
    old = tsl / "m4_results/TimesNet/Monthly_forecast.csv"
    old.parent.mkdir(parents=True)
    old.write_text("V1\n123\n", encoding="utf-8")
    monkeypatch.setattr(worker, "TSL_DIR", tsl)
    class Process:
        def __init__(self, command, **kwargs):
            self.stdout = io.StringIO(">>>>>>>testing\n")
        def __enter__(self):
            return self
        def __exit__(self, *args):
            return False
        def wait(self):
            return 0
    monkeypatch.setattr(worker.subprocess, "Popen", Process)
    entry = worker.run_experiment(exp, {"training_seed": 2021}, tmp_path, tmp_path / "out", [], {})
    assert entry["status"] == "invalid_metrics"
    assert "new M4 forecast" in entry["error"]
    assert list((tmp_path / "out/runs").glob("*/previous_m4_results_*/Monthly_forecast.csv"))
    with pytest.raises(ValueError, match="successfully"):
        entry_payloads(entry)


def test_m4_success_archives_and_scores_the_new_forecast(tmp_path, monkeypatch):
    import pandas as pd
    exp = protocol.build_plan(["short_term"], ["TimesNet"], ["M4-Monthly"])[0][0]
    tsl = tmp_path / "tsl"
    monkeypatch.setattr(worker, "TSL_DIR", tsl)
    target = np.arange(37., 55.)
    data_dir = tmp_path / exp["data_subdir"]
    data_dir.mkdir(parents=True)
    pd.DataFrame({"id": ["M1"], **{f"F{i+1}": [value - 1] for i, value in enumerate(target)}}).to_csv(data_dir / "submission-Naive2.csv", index=False)
    def load(training=True, **kwargs):
        return types.SimpleNamespace(ids=np.array(["M1"]), groups=np.array(["Monthly"]), frequencies=np.array([12]),
                                     values=[np.arange(1., 37.) if training else target])
    monkeypatch.setitem(sys.modules, "data_provider", types.ModuleType("data_provider"))
    module = types.ModuleType("data_provider.m4")
    module.M4Dataset = types.SimpleNamespace(load=load)
    monkeypatch.setitem(sys.modules, "data_provider.m4", module)
    class Process:
        def __init__(self, command, **kwargs):
            forecast = tsl / "m4_results/TimesNet/Monthly_forecast.csv"
            forecast.parent.mkdir(parents=True)
            # Match upstream: the first forecast is a numeric CSV index, not a series ID.
            frame = pd.DataFrame([target], columns=[f"V{i+1}" for i in range(len(target))])
            frame.set_index("V1").to_csv(forecast)
            self.stdout = io.StringIO(">>>>>>>testing\n")
        def __enter__(self):
            return self
        def __exit__(self, *args):
            return False
        def wait(self):
            return 0
    monkeypatch.setattr(worker.subprocess, "Popen", Process)
    entry = worker.run_experiment(exp, {"training_seed": 2021}, tmp_path, tmp_path / "out", [], {})
    assert entry["status"] == "succeeded"
    assert entry["metrics"] == {"SMAPE": 0., "MASE": 0., "OWA": 0.}
    assert (tmp_path / "out/runs" / entry["run_id"] / "forecast.csv").is_file()
    assert len(entry_payloads(entry)) == 3


def test_failed_preflight_never_starts_experiments(cli_worker, monkeypatch):
    output, tsl = cli_worker
    def fail_imports(*args, **kwargs):
        raise subprocess.CalledProcessError(1, args[0])
    monkeypatch.setattr(worker.subprocess, "run", fail_imports)
    with pytest.raises(SystemExit, match="2"):
        worker.main()
    assert not output.exists()
    assert not (tsl / ".benchmark-worker.lock").exists()


def test_failed_process_start_is_saved_and_releases_lock(cli_worker, monkeypatch):
    output, tsl = cli_worker
    def fail_start(*args, **kwargs):
        raise OSError("fixture process start failed")
    monkeypatch.setattr(worker.subprocess, "Popen", fail_start)
    with pytest.raises(SystemExit, match="1"):
        worker.main()
    entry = json.loads(output.read_text(encoding="utf-8"))[0]
    assert entry["status"] == "failed"
    assert entry["rc"] is None
    assert entry["error"] == "fixture process start failed"
    assert not (tsl / ".benchmark-worker.lock").exists()


def test_upload_dry_run_is_offline_and_preserves_experiment_dimensions(tmp_path, monkeypatch, capsys):
    import upload_results
    exp = protocol.build_plan(["imputation"], ["TimesNet"], ["ETTh1"])[0][0]
    identity = worker.experiment_identity(exp, {"training_seed": 2021}, [], {"fixture": True})
    entry = {"run_id": protocol.digest(identity), "provenance": identity,
             "model": exp["model"], "dataset": exp["dataset"], "task_tsl": exp["task_tsl"],
             "lookback_window": exp["config"]["seq_len"], "horizon": None,
             "mask_rate": exp["config"]["mask_rate"], "rc": 0, "status": "succeeded",
             "metrics": {"MSE": .2, "MAE": .1}}
    results = tmp_path / "results.json"
    results.write_text(json.dumps([entry]), encoding="utf-8")
    monkeypatch.setattr(upload_results, "load_environment", lambda: None)
    monkeypatch.setitem(sys.modules, "httpx", None)
    monkeypatch.setattr(sys, "argv", ["upload_results.py", "--results_file", str(results), "--dry_run"])
    upload_results.main()
    lines = capsys.readouterr().out.splitlines()
    payload = json.loads(lines[0])
    assert payload["run_id"] == entry["run_id"]
    assert payload["mask_rate"] == entry["mask_rate"]
    assert payload["lookback_window"] == 96
    assert lines[-1] == "Dry run: metrics=2, skipped_runs=0"


def test_protocol_refuses_to_claim_a_different_training_seed(tmp_path, monkeypatch):
    pinned = json.loads((protocol.BENCHMARK_DIR / "protocol.json").read_text(encoding="utf-8"))
    (tmp_path / "run.py").write_text("fix_seed = 2022\n", encoding="utf-8")
    monkeypatch.setattr(protocol.subprocess, "check_output", lambda *args, **kwargs: pinned["tsl_commit"])
    with pytest.raises(ValueError, match="training_seed"):
        protocol.load_protocol(tmp_path)


def test_dataset_only_verification_needs_no_torch(cli_worker, monkeypatch, capsys):
    output, _ = cli_worker
    monkeypatch.setitem(sys.modules, "torch", None)
    monkeypatch.setattr(sys, "argv", [*sys.argv, "--verify-data"])
    worker.main()
    assert "Verified 1 nonempty dataset files" in capsys.readouterr().out
    assert not output.exists()


def test_plan_counts_and_dataset_coverage():
    plan, _ = protocol.build_plan()
    summary = protocol.coverage_summary(plan)
    assert (summary["experiments"], summary["model_count"], summary["dataset_count"], summary["task_count"]) == (1003, 27, 30, 5)
    assert summary["by_task"] == {"long_term_forecast": 585, "short_term_forecast": 101,
                                  "imputation": 128, "anomaly_detection": 39, "classification": 150}
    assert len({path.relative_to(protocol.TSL_DIR / "dataset") for exp in plan
                for path in protocol.required_files(exp, protocol.TSL_DIR / "dataset")}) == 47


def test_film_univariate_broadcast_recipe_is_reported_and_excluded():
    plan, blocked = protocol.build_plan(["long_term"], ["FiLM"], ["ECL"])
    assert not plan
    assert any(row["script"].endswith("ECL_script/FiLM.sh") and "broadcasts" in row["reason"] for row in blocked)
