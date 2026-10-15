import hashlib
import os
import sys
import types
from pathlib import Path

import pytest
from protocol import build_plan, digest, load_environment, script_commands
from run_benchmark import m4_metrics, parse_tsl_log, valid_metrics
from storage import download_object, safe_target
from upload_results import entry_payloads


def test_worker_configuration_preserves_environment_and_excludes_backend_secrets(tmp_path, monkeypatch):
    monkeypatch.setenv("BENCHMARK_API_TOKEN", "provided-by-scheduler")
    monkeypatch.delenv("API_URL", raising=False)
    monkeypatch.delenv("ADMIN_SECRET_KEY", raising=False)
    (tmp_path / "backend.env").write_text("ADMIN_SECRET_KEY=web-server-only\n", encoding="utf-8")
    load_environment(tmp_path)
    assert "ADMIN_SECRET_KEY" not in os.environ
    (tmp_path / "benchmark.env").write_text(
        'BENCHMARK_API_TOKEN=file-token\nAPI_URL="https://benchmark.example/api"\n', encoding="utf-8"
    )
    load_environment(tmp_path)
    assert os.environ["BENCHMARK_API_TOKEN"] == "provided-by-scheduler"
    assert os.environ["API_URL"] == "https://benchmark.example/api"
    assert "ADMIN_SECRET_KEY" not in os.environ


def test_metric_parser_scientific_notation_and_final_test_accuracy():
    assert parse_tsl_log(">>>>>>>testing\nmse:1.2e-05, mae:3E-3", "imputation") == {"MSE": 1.2e-5, "MAE": .003}
    log = "Epoch validation accuracy:0.99\n>>>>>>>testing : model\naccuracy:0.72\n"
    assert parse_tsl_log(log, "classification") == {"Accuracy": .72}
    assert parse_tsl_log("validation accuracy:0.99", "classification") == {}
    assert not valid_metrics({"MSE": float("nan"), "MAE": .1}, "imputation")
    assert not valid_metrics({"Accuracy": 72}, "classification")
    assert parse_tsl_log(">>>>>>>testing\nAccuracy :0.9, Precision :0.8, Recall :0.7, F-score :0.75", "anomaly_detection") == {"F1": .75, "Precision": .8, "Recall": .7}


def test_upstream_settings_and_m4_effective_dimensions():
    plan, _ = build_plan(["long_term"], ["TimesNet"], ["ETTh1"])
    assert {e["config"]["pred_len"] for e in plan} == {96, 192, 336, 720}
    assert all(e["config"]["d_model"] == 16 for e in plan)
    m4, _ = build_plan(["short_term"], ["TimesNet"], ["M4-Monthly"])
    assert len(m4) == 1
    assert m4[0]["config"]["enc_in"] == 1
    assert m4[0]["config"]["pred_len"] == 18
    assert m4[0]["config"]["seq_len"] == 36
    assert m4[0]["config"]["loss"] == "SMAPE"


def test_nested_shell_loops_and_quoted_model_ids(tmp_path):
    script = tmp_path / "script.sh"
    script.write_text("model=TimesNet\nfor pred in 96 192\n\ndo\nfor rate in 0.125 0.25; do\npython -u run.py --model $model --model_id ETT_$pred'_'$rate\ndone\ndone\n")
    commands = script_commands(script)
    assert len(commands) == 4
    assert commands[-1] == ["--model", "TimesNet", "--model_id", "ETT_192_0.25"]


def imputation_entry():
    config = {"model": "TimesNet", "task_name": "imputation", "data": "ETTh1", "seq_len": 96, "mask_rate": .125}
    provenance = {"config": config, "protocol": {"name": "test"}, "script_sha256": "a" * 64,
                  "dataset_files": [{"sha256": "b" * 64}], "environment": {"python": "3.12"}}
    return {"run_id": digest(provenance), "model": "TimesNet", "task_tsl": "imputation", "dataset": "ETTh1",
            "lookback_window": 96, "mask_rate": .125, "horizon": None,
            "metrics": {"MSE": .2, "MAE": .3}, "rc": 0, "status": "succeeded", "provenance": provenance}


def test_upload_keeps_mask_rate_and_rejects_failed_or_altered_results():
    entry = imputation_entry()
    payloads = entry_payloads(entry)
    assert all(p["mask_rate"] == .125 and p["prediction_horizon"] is None for p in payloads)
    entry["rc"] = 1
    with pytest.raises(ValueError, match="successfully"):
        entry_payloads(entry)
    entry = imputation_entry()
    entry["provenance"]["config"]["seq_len"] = 512
    with pytest.raises(ValueError, match="identity"):
        entry_payloads(entry)
    entry = imputation_entry()
    entry["mask_rate"] = .25
    with pytest.raises(ValueError, match="mask_rate"):
        entry_payloads(entry)


@pytest.mark.parametrize("relative", ["../x", "folder/../../x", "/outside", "C:/outside", "folder\\..\\outside", "folder/./x"])
def test_r2_object_paths_cannot_escape_cache(tmp_path, relative):
    with pytest.raises(ValueError):
        safe_target(tmp_path, relative)


class FakeR2:
    def __init__(self, content):
        self.content, self.downloads = content, 0
    def head_object(self, **kwargs):
        return {"ContentLength": len(self.content), "ETag": '"revision1"', "Metadata": {"sha256": hashlib.sha256(self.content).hexdigest()}}
    def download_file(self, bucket, key, target):
        self.downloads += 1
        Path(target).write_bytes(self.content)


def test_r2_same_size_corruption_is_redownloaded(tmp_path):
    client = FakeR2(b"good")
    target = tmp_path / "data.csv"
    target.write_bytes(b"evil")
    action, cache = download_object(client, "bucket", "key", target)
    assert action == "downloaded" and target.read_bytes() == b"good"
    action, _ = download_object(client, "bucket", "key", target, cache)
    assert action == "skipped" and client.downloads == 1


def test_r2_partial_download_does_not_replace_existing_dataset(tmp_path):
    client = FakeR2(b"good")
    def partial_download(bucket, key, target):
        Path(target).write_bytes(b"bad")
    client.download_file = partial_download
    target = tmp_path / "data.csv"
    target.write_bytes(b"old!")
    with pytest.raises(ValueError):
        download_object(client, "bucket", "key", target)
    assert target.read_bytes() == b"old!"
    assert not target.with_name("data.csv.partial").exists()


def test_m4_weekly_scoring_is_per_subset_and_baseline_relative(tmp_path, monkeypatch):
    import numpy as np
    import pandas as pd
    def dataset(training=True, dataset_file=None):
        return types.SimpleNamespace(ids=np.array(["W1"]), groups=np.array(["Weekly"]), frequencies=np.array([1]),
                                     values=[np.array([1., 2., 3.]) if training else np.array([4., 5.])])
    module = types.ModuleType("data_provider.m4")
    module.M4Dataset = types.SimpleNamespace(load=dataset)
    monkeypatch.setitem(sys.modules, "data_provider", types.ModuleType("data_provider"))
    monkeypatch.setitem(sys.modules, "data_provider.m4", module)
    pd.DataFrame({"id": ["W1"], "F1": [3.], "F2": [4.]}).to_csv(tmp_path / "submission-Naive2.csv", index=False)
    forecast = tmp_path / "forecast.csv"
    pd.DataFrame({"V1": [3.], "V2": [4.]}).to_csv(forecast, index=False)
    scores = m4_metrics(forecast, tmp_path, "Weekly")
    assert scores["MASE"] == 1 and scores["OWA"] == 1
    pd.DataFrame({"V1": [4.], "V2": [5.]}).to_csv(forecast, index=False)
    assert m4_metrics(forecast, tmp_path, "Weekly") == {"SMAPE": 0, "MASE": 0, "OWA": 0}


@pytest.mark.parametrize("returncode, expected", [(0, "succeeded"), (1, "failed")])
def test_worker_never_accepts_metrics_from_failed_process(tmp_path, monkeypatch, returncode, expected):
    import io
    import run_benchmark
    class FakeProcess:
        def __init__(self, *args, **kwargs):
            self.stdout = io.StringIO(">>>>>>>testing : model\naccuracy:0.75\n")
        def __enter__(self):
            return self
        def __exit__(self, *args):
            return False
        def wait(self):
            return returncode
    monkeypatch.setattr(run_benchmark.subprocess, "Popen", FakeProcess)
    monkeypatch.setattr(run_benchmark, "TSL_DIR", tmp_path / "tsl")
    exp = {"model": "TimesNet", "task_tsl": "classification", "dataset": "Heartbeat",
           "args": ["--model", "TimesNet"], "data_subdir": "Heartbeat", "script": "script.sh",
           "script_sha256": "a" * 64, "config": {"seq_len": 96, "pred_len": 96}}
    entry = run_benchmark.run_experiment(exp, {"training_seed": 2021}, tmp_path / "datasets",
                                         tmp_path / "results", [], {})
    assert entry["status"] == expected
    if returncode:
        assert entry["metrics"] == {}
    else:
        assert entry["metrics"] == {"Accuracy": .75} and entry["lookback_window"] is None
