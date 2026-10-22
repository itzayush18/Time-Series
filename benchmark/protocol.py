"""Read upstream scripts without executing a shell or importing torch."""
import argparse
import ast
import hashlib
import json
import re
import shlex
import subprocess
from pathlib import Path, PurePosixPath

BENCHMARK_DIR = Path(__file__).resolve().parent
TSL_DIR = BENCHMARK_DIR / "tsl"
TASK_MAP = {
    "long_term": "long_term_forecast", "short_term": "short_term_forecast",
    "imputation": "imputation", "anomaly_detection": "anomaly_detection",
    "classification": "classification",
}
ALL_TASKS = list(TASK_MAP)
REQUIRED_METRICS = {
    "long_term_forecast": {"MSE", "MAE"}, "imputation": {"MSE", "MAE"},
    "short_term_forecast": {"SMAPE", "MASE", "OWA"},
    "anomaly_detection": {"F1", "Precision", "Recall"}, "classification": {"Accuracy"},
}
DATASET_ALIASES = {
    "electricity": "ECL", "exchange_rate": "Exchange", "weather": "Weather",
    "traffic": "Traffic", "national_illness": "ILI", "SWAT": "SWaT",
}


def load_environment(repo_root=None):
    """Load worker configuration without reading the web server's secrets."""
    env_path = Path(repo_root or BENCHMARK_DIR.parent) / "benchmark.env"
    if env_path.is_file():
        from dotenv import load_dotenv

        load_dotenv(env_path, override=False)


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def sha256_file(path):
    h = hashlib.sha256()
    with Path(path).open("rb") as handle:
        while chunk := handle.read(4 * 1024 * 1024):
            h.update(chunk)
    return h.hexdigest()


def sha256_source(path):
    """Portable source identity for submission recipes (Git CRLF checkout safe)."""
    return hashlib.sha256(Path(path).read_bytes().replace(b"\r\n", b"\n")).hexdigest()


def load_protocol(tsl_dir=TSL_DIR):
    protocol = json.loads((BENCHMARK_DIR / "protocol.json").read_text(encoding="utf-8"))
    commit = subprocess.check_output(["git", "-C", str(tsl_dir), "rev-parse", "HEAD"], text=True).strip()
    if commit != protocol["tsl_commit"]:
        raise ValueError(f"TSL commit {commit} differs from pinned {protocol['tsl_commit']}. Review protocol.json before changing it.")
    tree = ast.parse((Path(tsl_dir) / "run.py").read_text(encoding="utf-8"))
    seeds = [ast.literal_eval(node.value) for node in ast.walk(tree)
             if isinstance(node, ast.Assign) and any(isinstance(target, ast.Name) and target.id == "fix_seed" for target in node.targets)]
    if seeds != [protocol["training_seed"]]:
        raise ValueError("Protocol training_seed differs from the pinned TSL entrypoint")
    for args in (["diff", "--quiet"], ["diff", "--cached", "--quiet"]):
        if subprocess.run(["git", "-C", str(tsl_dir), *args], check=False).returncode:
            raise ValueError("TSL has tracked edits; benchmark provenance requires a clean pinned checkout.")
    status = subprocess.check_output(["git", "-C", str(tsl_dir), "status", "--porcelain", "--untracked-files=all", "--",
                                      "models", "layers", "exp", "data_provider", "utils", "scripts", "run.py"], text=True)
    if status.strip():
        raise ValueError("TSL contains untracked or edited benchmark source files; use a clean pinned checkout.")
    return protocol


def upstream_parser(tsl_dir):
    """Recreate only literal argparse declarations; never execute upstream code."""
    parser = argparse.ArgumentParser(add_help=False, exit_on_error=False, allow_abbrev=False)
    tree = ast.parse((tsl_dir / "run.py").read_text(encoding="utf-8"))
    for node in ast.walk(tree):
        if not isinstance(node, ast.Call) or not isinstance(node.func, ast.Attribute) or node.func.attr != "add_argument":
            continue
        names = [ast.literal_eval(arg) for arg in node.args]
        kwargs = {}
        for kw in node.keywords:
            if kw.arg in {"default", "action", "nargs", "required", "dest", "choices"}:
                kwargs[kw.arg] = ast.literal_eval(kw.value)
            elif kw.arg == "type":
                kwargs["type"] = {"int": int, "float": float, "str": str, "bool": bool}[kw.value.id]
        parser.add_argument(*names, **kwargs)
    return parser


def expand(text, env):
    if "$(" in text or "`" in text:
        raise ValueError("Shell substitution requires an explicitly reviewed adapter")
    pattern = r"'[^']*'|\$\{([^}]+)\}|\$([A-Za-z_][A-Za-z_0-9]*)"
    def replace(m):
        if m.group(0).startswith("'"):
            return m.group(0)
        key = m.group(1) or m.group(2)
        indices = re.fullmatch(r"!([A-Za-z_][A-Za-z_0-9]*)\[@\]", key)
        if indices:
            return " ".join(map(str, range(len(env[indices.group(1)]))))
        item = re.fullmatch(r"([A-Za-z_][A-Za-z_0-9]*)\[([^]]+)\]", key)
        if item:
            index = item.group(2)
            if index.startswith("$"):
                index = str(env[index[1:]])
            return str(env[item.group(1)][int(index)])
        if key not in env or isinstance(env[key], list):
            raise ValueError(f"Unresolved shell variable: {key}")
        return str(env[key])
    return re.sub(pattern, replace, text)


def script_commands(path):
    source = path.read_text(encoding="utf-8")
    if "instead of this script" in source:
        raise ValueError("Upstream requires per-experiment edits to model source (WPMixer); needs a dedicated adapter")
    lines = [line.strip() for line in re.sub(r"\\\r?\n", " ", source).splitlines()]
    commands = []
    env = {}
    def walk(start, end):
        i = start
        while i < end:
            line = lines[i]
            i += 1
            if not line or line.startswith("#"):
                continue
            loop = re.fullmatch(r"for ([A-Za-z_][A-Za-z_0-9]*) in (.*?)(?:;\s*do)?", line)
            if loop:
                begin = i
                while begin < end and (not lines[begin] or lines[begin].startswith("#")):
                    begin += 1
                if begin < end and lines[begin] == "do":
                    begin += 1
                depth, finish = 1, begin
                while finish < end:
                    if lines[finish].startswith("for "):
                        depth += 1
                    if lines[finish] == "done":
                        depth -= 1
                        if depth == 0:
                            break
                    finish += 1
                if finish == end:
                    raise ValueError("Unclosed shell loop")
                values = expand(loop.group(2), env)
                # Array indices may be quoted as a group in Bash.
                values = values.strip('"')
                for value in shlex.split(values, comments=True):
                    env[loop.group(1)] = value
                    walk(begin, finish)
                i = finish + 1
                continue
            assignment = re.fullmatch(r"(?:export\s+)?([A-Za-z_][A-Za-z_0-9]*)=(.*)", line)
            if assignment:
                name, value = assignment.groups()
                if name == "CUDA_VISIBLE_DEVICES":
                    continue  # Device selection belongs to the worker.
                value = expand(value, env)
                if value.startswith("(") and value.endswith(")"):
                    env[name] = shlex.split(value[1:-1], comments=True)
                else:
                    words = shlex.split(value, comments=True)
                    if len(words) != 1:
                        raise ValueError(f"Unsupported assignment: {name}")
                    env[name] = words[0]
                continue
            words = shlex.split(expand(line, env), comments=True)
            if not words:
                continue
            if words[0] not in {"python", "python3"}:
                raise ValueError(f"Unsupported shell statement: {words[0]}")
            offset = 2 if len(words) > 1 and words[1] == "-u" else 1
            if len(words) <= offset or words[offset] != "run.py":
                raise ValueError("Only run.py commands can be planned")
            args = words[offset + 1:]
            if any(w in {"|", ">", ">>", "&", ";", "&&"} for w in args):
                raise ValueError("Shell redirection needs a reviewed adapter")
            commands.append(args)
    walk(0, len(lines))
    return commands


def dataset_name(config):
    if config["data"] == "m4":
        return "M4-" + config["seasonal_patterns"]
    if config["data"] == "custom":
        stem = Path(config["data_path"]).stem
        return DATASET_ALIASES.get(stem, stem)
    if config["data"] == "UEA":
        return Path(config["root_path"].rstrip("/")).name
    return DATASET_ALIASES.get(config["data"], config["data"])


def build_plan(tasks=None, models=None, datasets=None, lookback=None, tsl_dir=TSL_DIR):
    parser = upstream_parser(tsl_dir)
    experiments, blocked = [], []
    for task in tasks or ALL_TASKS:
        for script in sorted((tsl_dir / "scripts" / TASK_MAP[task]).rglob("*.sh")):
            relative = script.relative_to(tsl_dir).as_posix()
            if "AugmentSample" in script.parts:
                continue
            try:
                raw_commands = script_commands(script)
            except (ValueError, KeyError, IndexError) as exc:
                blocked.append({"script": relative, "reason": str(exc)})
                continue
            for raw_args in raw_commands:
                try:
                    parsed, unknown = parser.parse_known_args(raw_args)
                    config = vars(parsed)
                    if models and config["model"] not in models:
                        continue
                    if config["task_name"] != TASK_MAP[task]:
                        raise ValueError(f"Separate task/protocol: {config['task_name']}")
                    if unknown:
                        raise ValueError(f"Unknown CLI arguments: {unknown}")
                    if not config["is_training"] or config["itr"] != 1:
                        raise ValueError("Pretrained checkpoint evaluation or multiple itr requires a dedicated adapter")
                    if config["augmentation_ratio"]:
                        raise ValueError("Augmentation requires a separate protocol")
                    if not config["use_gpu"] or config["gpu_type"] != "cuda" or config["use_multi_gpu"]:
                        raise ValueError("This protocol requires a single CUDA GPU")
                    if config["model"] == "FiLM" and config["features"] == "S" and config["enc_in"] != 1:
                        raise ValueError("FiLM univariate input broadcasts across configured enc_in channels; requires a reviewed recipe")
                    if not (tsl_dir / "models" / (config["model"] + ".py")).is_file():
                        raise ValueError(f"Model module missing: {config['model']}")
                    if config["data"] not in {"ETTh1", "ETTh2", "ETTm1", "ETTm2", "custom", "m4", "SMD", "MSL", "SMAP", "SWAT", "PSM", "UEA"}:
                        raise ValueError(f"Unsupported data loader: {config['data']}")
                    if config["data"] == "m4":
                        meta = ast.parse((tsl_dir / "data_provider" / "m4.py").read_text(encoding="utf-8"))
                        cls = next(n for n in meta.body if isinstance(n, ast.ClassDef) and n.name == "M4Meta")
                        horizons = next(ast.literal_eval(n.value) for n in cls.body if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "horizons_map" for t in n.targets))
                        config["pred_len"] = horizons[config["seasonal_patterns"]]
                        config["seq_len"], config["label_len"] = 2 * config["pred_len"], config["pred_len"]
                    name = dataset_name(config)
                    if config["data"] == "UEA" and config["model_id"] != name:
                        raise ValueError("UEA model_id must match the dataset filename stem")
                    if datasets and name not in datasets:
                        continue
                    if lookback is not None and config["seq_len"] != lookback:
                        continue
                    # Scripts use POSIX paths, even when inspected on Windows.
                    data_path = PurePosixPath(config["root_path"])
                    parts = data_path.parts
                    if data_path.is_absolute() or ".." in parts or not parts or parts[0] not in {"dataset", "data"}:
                        raise ValueError(f"Nonstandard root_path: {data_path}")
                    subdir = PurePosixPath(*parts[1:]).as_posix()
                    experiments.append({"model": config["model"], "task_tsl": config["task_name"],
                        "dataset": name, "script": relative, "script_sha256": sha256_file(script),
                        "args": raw_args, "config": config, "data_subdir": subdir})
                except (ValueError, argparse.ArgumentError, SystemExit) as exc:
                    blocked.append({"script": relative, "reason": str(exc)})
    # Exact duplicate configurations in helper scripts are one experiment.
    unique = {}
    for exp in experiments:
        identity = {k: v for k, v in exp["config"].items() if k != "model_id"}
        unique.setdefault(digest(identity), exp)
    return list(unique.values()), [dict(item) for item in {digest(b): b for b in blocked}.values()]


def coverage_summary(plan):
    """Describe actual recipe coverage, not a full model/dataset Cartesian product."""
    from collections import Counter
    tasks = sorted({e["task_tsl"] for e in plan})
    models = sorted({e["model"] for e in plan})
    datasets = sorted({e["dataset"] for e in plan})
    return {
        "experiments": len(plan), "task_count": len(tasks),
        "model_count": len(models), "dataset_count": len(datasets),
        "by_task": dict(Counter(e["task_tsl"] for e in plan)),
        "models": models, "datasets": datasets,
        "coverage": {model: dict(Counter(e["task_tsl"] for e in plan if e["model"] == model)) for model in models},
        "task_coverage": {task: {
            "models": sorted({e["model"] for e in plan if e["task_tsl"] == task}),
            "datasets": sorted({e["dataset"] for e in plan if e["task_tsl"] == task}),
            "lookbacks": sorted({e["config"]["seq_len"] for e in plan if e["task_tsl"] == task and task in {"long_term_forecast", "short_term_forecast", "imputation"}}),
            "horizons": sorted({e["config"]["pred_len"] for e in plan if e["task_tsl"] == task and task in {"long_term_forecast", "short_term_forecast"}}),
            "mask_rates": sorted({e["config"]["mask_rate"] for e in plan if e["task_tsl"] == task and task == "imputation"}),
        } for task in tasks},
    }


def required_files(experiment, data_root):
    config = experiment["config"]
    folder = Path(data_root).resolve() / experiment["data_subdir"]
    folder.resolve().relative_to(Path(data_root).resolve())
    task, data = experiment["task_tsl"], config["data"]
    if task in {"long_term_forecast", "imputation"}:
        names = [config["data_path"]]
    elif data == "m4":
        names = ["M4-info.csv", "training.npz", "test.npz", "submission-Naive2.csv"]
    elif data in {"SMD", "MSL", "SMAP"}:
        names = [f"{data}_{suffix}.npy" for suffix in ("train", "test", "test_label")]
    elif data == "PSM":
        names = ["train.csv", "test.csv", "test_label.csv"]
    elif data == "SWAT":
        names = ["swat_train2.csv", "swat2.csv"]
    else:
        names = [experiment["dataset"] + "_TRAIN.ts", experiment["dataset"] + "_TEST.ts"]
    paths = [folder / name for name in names]
    for path in paths:
        path.resolve().relative_to(Path(data_root).resolve())
    return paths


def set_arg(args, name, value):
    args = list(args)
    flag = "--" + name
    if flag in args:
        index = args.index(flag)
        args[index + 1] = str(value)
    else:
        args += [flag, str(value)]
    return args
