"""CPU-only contracts for pinned model tasks, dataset coverage and recipe shapes.

Inspect task guards and execute only unsupported forward paths in isolation.
These checks do not import model packages, initialize models or run training.
"""
import ast
from collections import Counter
import inspect
import sys
from types import SimpleNamespace

import pytest

from protocol import TSL_DIR, TASK_MAP, build_plan, coverage_summary, sha256_file

TASKS = [*TASK_MAP.values(), "zero_shot_forecast"]


def model_ast(path):
    tree = ast.parse(path.read_text(encoding="utf-8"))
    cls = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == "Model")
    forward = next(n for n in cls.body if isinstance(n, ast.FunctionDef) and n.name == "forward")
    return tree, cls, forward


def has_task_guard(node):
    return any(isinstance(n, ast.Attribute) and n.attr == "task_name" for n in ast.walk(node))


def dispatch_body(body):
    """Preserve task guards/rejections; replace tensor-return bodies by a marker."""
    reduced = []
    for node in body:
        if isinstance(node, ast.If) and has_task_guard(node.test):
            reduced.append(ast.If(test=node.test, body=dispatch_body(node.body), orelse=dispatch_body(node.orelse) if node.orelse else []))
        elif isinstance(node, ast.If):
            # TimeXer has feature-specific forecast paths inside its task guard.
            returns = [n for n in ast.walk(node) if isinstance(n, ast.Return)]
            if returns and all(n.value is not None and not (isinstance(n.value, ast.Constant) and n.value.value is None) for n in returns):
                reduced.append(ast.Return(value=ast.Constant(value="BRANCH")))
            elif returns:
                raise ValueError("Mixed feature-dependent task support requires manual review")
        elif isinstance(node, ast.Raise):
            reduced.append(node)
        elif isinstance(node, ast.Return):
            is_none = node.value is None or isinstance(node.value, ast.Constant) and node.value.value is None
            reduced.append(ast.Return(value=ast.Constant(value=None if is_none else "BRANCH")))
    return reduced or [ast.Pass()]


def compile_forward(node, reduce=False):
    function = ast.FunctionDef(name="forward", args=node.args, body=dispatch_body(node.body) if reduce else node.body,
                               decorator_list=[], returns=None, type_comment=None)
    module = ast.fix_missing_locations(ast.Module(body=[function], type_ignores=[]))
    scope = {}
    exec(compile(module, "isolated_pinned_forward", "exec"), scope)
    return scope["forward"]


def audit_model(path):
    tree, cls, forward = model_ast(path)
    guarded = any(isinstance(n, ast.If) and has_task_guard(n.test) for n in ast.walk(forward))
    original = compile_forward(forward)
    dispatcher = compile_forward(forward, reduce=True) if guarded else None
    outcomes = {}
    for task in TASKS:
        probe = SimpleNamespace(task_name=task)
        if not guarded:
            outcomes[task] = {"status": "UNGUARDED", "validation": "manual interface review required"}
            continue
        try:
            status = "BRANCH" if dispatcher(probe, None, None, None, None) == "BRANCH" else "NONE"
            outcome = {"status": status, "validation": "task guards inspected; tensor body not executed"}
        except (NotImplementedError, ValueError) as exc:
            outcome = {"status": "ERROR", "exception": type(exc).__name__, "message": str(exc)}
        if outcome["status"] in {"NONE", "ERROR"}:
            # Execute the actual unchanged method only on an unsupported path.
            try:
                result = original(probe, None, None, None, None)
                if result is not None or outcome["status"] != "NONE":
                    raise AssertionError("Original forward and task-guard audit disagree")
            except (NotImplementedError, ValueError) as exc:
                if outcome["status"] != "ERROR" or type(exc).__name__ != outcome["exception"]:
                    raise AssertionError("Original forward and rejection audit disagree") from exc
            outcome["validation"] = "original unsupported forward path executed without model initialization"
        outcomes[task] = outcome
    # Real imputation pipeline supplies five inputs after self; PAttn takes four.
    try:
        inspect.signature(original).bind(None, None, None, None, None, None)
        accepts_mask = True
    except TypeError:
        accepts_mask = False
    imports = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            imports.update(alias.name.split(".")[0] for alias in node.names)
        elif isinstance(node, ast.ImportFrom) and node.module:
            imports.add(node.module.split(".")[0])
    external = sorted(imports - set(sys.stdlib_module_names) - {"torch", "layers", "utils", "models", "data_provider", "exp"})
    return {"model": path.stem, "class_line": cls.lineno, "forward_line": forward.lineno,
            "sha256": sha256_file(path), "tasks": outcomes, "accepts_imputation_mask": accepts_mask,
            "additional_direct_imports": external}


def tft_registry():
    tree, _, _ = model_ast(TSL_DIR / "models/TemporalFusionTransformer.py")
    assignment = next(n for n in tree.body if isinstance(n, ast.Assign)
                      and any(isinstance(t, ast.Name) and t.id == "datatype_dict" for t in n.targets))
    return {ast.literal_eval(key) for key in assignment.value.keys}


def tft_dataset_probe(loader):
    """Execute the exact registry subscript used by TFT, without constructing it."""
    tree, cls, _ = model_ast(TSL_DIR / "models/TemporalFusionTransformer.py")
    init = next(n for n in cls.body if isinstance(n, ast.FunctionDef) and n.name == "__init__")
    node = next(n for n in ast.walk(init) if isinstance(n, ast.Subscript) and isinstance(n.value, ast.Name) and n.value.id == "datatype_dict")
    registry = {name: SimpleNamespace(static=[], observed=list(range(7))) for name in tft_registry()}
    return eval(compile(ast.Expression(body=node), "pinned_tft_dataset_lookup", "eval"),
                {"datatype_dict": registry, "configs": SimpleNamespace(data=loader)})


def blocked_pairs():
    result = {}
    def add(model, task, datasets, reason):
        for dataset in datasets:
            result[model, task, dataset] = reason
    add("FiLM", "long_term_forecast", ["ECL"], "univariate input broadcasts across 321 affine channels")
    add("Crossformer", "long_term_forecast", ["ILI"], "invalid -dropout argument")
    add("ETSformer", "short_term_forecast", ["M4-Monthly"], "root_path escapes the standard dataset root")
    add("MICN", "imputation", ["ETTh1"], "unsupported --conv_kernel argument")
    add("WPMixer", "long_term_forecast", ["ECL", "ETTh1", "ETTh2", "ETTm1", "ETTm2", "Traffic", "Weather"], "requires per-experiment upstream model-source edits")
    add("MambaSingleLayer", "classification", ["EthanolConcentration", "FaceDetection", "Handwriting", "Heartbeat", "JapaneseVowels", "PEMS-SF", "SelfRegulationSCP1", "SelfRegulationSCP2", "SpokenArabicDigits", "UWaveGestureLibrary"], "checkpoint evaluation and Bash functions are outside this protocol")
    # The filename suggests TSMixer, but the command actually names missing MTSMixer.
    add("TSMixer", "short_term_forecast", ["M4-" + s for s in ["Daily", "Hourly", "Monthly", "Quarterly", "Weekly", "Yearly"]], "TSMixer_M4.sh names missing MTSMixer, not the installed TSMixer module")
    return result


def recipe_constraints(plan):
    """Check a narrow, source-reviewed set of necessary (not sufficient) shapes."""
    checked = Counter()
    violations = []
    for exp in plan:
        model, cfg = exp["model"], exp["config"]
        if model == "ETSformer":
            valid = cfg["e_layers"] == cfg["d_layers"]
            condition = "e_layers == d_layers"
        elif model == "SegRNN":
            valid = cfg["seg_len"] > 0 and cfg["seq_len"] % cfg["seg_len"] == 0 and cfg["pred_len"] % cfg["seg_len"] == 0
            condition = "lookback and horizon divisible by seg_len"
        elif model == "TimeXer":
            valid = cfg["patch_len"] > 0 and cfg["seq_len"] >= cfg["patch_len"]
            condition = "lookback >= positive patch_len"
        elif model in {"Mamba", "MambaSimple"}:
            valid = cfg["seq_len"] >= cfg["pred_len"]
            condition = "lookback >= requested horizon"
        else:
            continue
        checked[model] += 1
        if not valid:
            violations.append({"model": model, "dataset": exp["dataset"], "script": exp["script"], "condition": condition})
    return {"checked_by_model": dict(checked), "checked_recipes": sum(checked.values()), "violations": violations}


def code_symbol(model, task):
    if model["model"] == "PAttn":
        return {"long_term_forecast": "F", "short_term_forecast": "F", "imputation": "I", "classification": "I"}.get(task, "?")
    return {"BRANCH": "S", "NONE": "N", "ERROR": "X", "UNGUARDED": "?"}[model["tasks"][task]["status"]]


def cell(model, task, dataset, counts, blocked):
    key = model["model"], task, dataset
    if counts[key]:
        return str(counts[key])
    if key in blocked:
        return "B"
    if model["model"] == "TemporalFusionTransformer" and task in {"long_term_forecast", "short_term_forecast"} and dataset not in tft_registry():
        return "D"
    status = code_symbol(model, task)
    return {"S": "R", "F": "R", "I": "I", "?": "?", "X": "X", "N": "N"}[status]


ALL_FIVE = {
    "Autoformer", "Crossformer", "DLinear", "ETSformer", "FEDformer", "FiLM", "Informer",
    "iTransformer", "LightTS", "MICN", "MSGNet", "Nonstationary_Transformer", "PatchTST",
    "Pyraformer", "Reformer", "SegRNN", "TimeFilter", "TimeMixer", "TimesNet", "Transformer",
}
FORECAST_ONLY = {"FreTS", "Mamba", "MambaSimple", "MultiPatchFormer", "SCINet",
                 "TemporalFusionTransformer", "TimeXer", "TSMixer", "WPMixer"}
ZERO_ONLY = {"Chronos", "Chronos2", "Moirai", "Sundial", "TimeMoE", "TimesFM", "TiRex"}
EXPLICIT_FORECAST_REJECTION = {"FreTS", "MultiPatchFormer", "TSMixer", "WPMixer"}
MODELS = sorted(ALL_FIVE | FORECAST_ONLY | ZERO_ONLY | {"KANAD", "Koopa", "MambaSingleLayer", "TiDE", "PAttn"})


@pytest.fixture(scope="module")
def inventory():
    return {name: audit_model(TSL_DIR / "models" / (name + ".py")) for name in MODELS}


def expected_status(model, task):
    # Explicit, human-reviewed contracts, independent of AST branch extraction.
    if model == "PAttn":
        return "UNGUARDED"
    if model in ALL_FIVE:
        return "BRANCH" if task != "zero_shot_forecast" else "ERROR" if model == "TimeMixer" else "NONE"
    if model in ZERO_ONLY:
        return "BRANCH" if task == "zero_shot_forecast" else "NONE"
    if model in FORECAST_ONLY:
        if task in {"long_term_forecast", "short_term_forecast"}:
            return "BRANCH"
        if model in EXPLICIT_FORECAST_REJECTION and (task != "zero_shot_forecast" or model in {"FreTS", "TSMixer"}):
            return "ERROR"
        return "NONE"
    if model == "KANAD":
        return "BRANCH" if task == "anomaly_detection" else "NONE" if task == "zero_shot_forecast" else "ERROR"
    if model == "Koopa":
        return "BRANCH" if task == "long_term_forecast" else "NONE"
    if model == "MambaSingleLayer":
        return "BRANCH" if task == "classification" else "ERROR"
    if model == "TiDE":
        return "BRANCH" if task in {"long_term_forecast", "short_term_forecast", "imputation"} else "ERROR" if task in {"anomaly_detection", "classification"} else "NONE"
    raise AssertionError("Model requires a reviewed compatibility contract")


@pytest.mark.parametrize("model", MODELS)
@pytest.mark.parametrize("task", TASKS)
def test_every_model_task_contract(model, task, inventory):
    outcome = inventory[model]["tasks"][task]
    assert outcome["status"] == expected_status(model, task)
    if outcome["status"] in {"NONE", "ERROR"}:
        assert outcome["validation"] == "original unsupported forward path executed without model initialization"


def test_inventory_covers_every_upstream_model_file(inventory):
    actual = {path.stem for path in (TSL_DIR / "models").glob("*.py") if path.stem != "__init__"}
    assert set(inventory) == actual
    assert len(actual) == 41
    outcomes = Counter(outcome["status"] for model in inventory.values() for outcome in model["tasks"].values())
    assert outcomes == {"BRANCH": 131, "NONE": 83, "ERROR": 26, "UNGUARDED": 6}


@pytest.fixture(scope="module")
def plan():
    return build_plan()[0]


DATASET_LOADERS = {
    "ETTh1": "ETTh1", "ETTh2": "ETTh2", "ETTm1": "ETTm1", "ETTm2": "ETTm2",
    **{name: "custom" for name in ["ECL", "Exchange", "ILI", "Traffic", "Weather"]},
    **{"M4-" + name: "m4" for name in ["Yearly", "Quarterly", "Monthly", "Weekly", "Daily", "Hourly"]},
    **{name: name for name in ["SMD", "MSL", "SMAP", "PSM"]}, "SWaT": "SWAT",
    **{name: "UEA" for name in ["EthanolConcentration", "FaceDetection", "Handwriting", "Heartbeat",
                                "JapaneseVowels", "PEMS-SF", "SelfRegulationSCP1", "SelfRegulationSCP2",
                                "SpokenArabicDigits", "UWaveGestureLibrary"]},
}


@pytest.mark.parametrize("dataset,loader", sorted(DATASET_LOADERS.items()))
def test_tft_actual_registry_subscript_for_every_current_dataset(dataset, loader):
    if dataset in {"ETTh1", "ETTm1"}:
        assert tft_dataset_probe(loader).observed == list(range(7))
    else:
        with pytest.raises(KeyError):
            tft_dataset_probe(loader)


def test_tft_registry_and_dataset_loader_inventory(plan):
    assert tft_registry() == {"ETTh1", "ETTm1"}
    actual = {exp["dataset"]: exp["config"]["data"] for exp in plan}
    assert actual == DATASET_LOADERS


def test_pattn_rejects_the_actual_imputation_call_signature():
    _, _, forward = model_ast(TSL_DIR / "models/PAttn.py")
    method = compile_forward(forward)
    with pytest.raises(TypeError):
        inspect.signature(method).bind(None, None, None, None, None, None)


def test_every_dataset_cell_and_recipe_is_accounted_for(plan, inventory):
    counts = Counter((exp["model"], exp["task_tsl"], exp["dataset"]) for exp in plan)
    summary = coverage_summary(plan)
    cells = []
    blocks = blocked_pairs()
    for task in TASK_MAP.values():
        for model in inventory.values():
            for dataset in summary["task_coverage"][task]["datasets"]:
                cells.append(cell(model, task, dataset, counts, blocks))
    assert len(cells) == 1476
    assert sum(value.isdigit() for value in cells) == len(counts) == 462
    assert sum(int(value) for value in cells if value.isdigit()) == len(plan) == 1003
    assert cell(inventory["FiLM"], "long_term_forecast", "ECL", counts, blocks) == "B"
    assert cell(inventory["PatchTST"], "imputation", "ETTh1", counts, blocks) == "R"
    assert cell(inventory["KANAD"], "classification", "Heartbeat", counts, blocks) == "X"
    assert cell(inventory["Chronos2"], "long_term_forecast", "ETTh1", counts, blocks) == "N"
    assert cell(inventory["TemporalFusionTransformer"], "long_term_forecast", "ETTh2", counts, blocks) == "D"


def test_model_source_positions_are_valid(inventory):
    for name, model in inventory.items():
        path = TSL_DIR / "models" / (name + ".py")
        assert 1 <= model["forward_line"] <= len(path.read_text(encoding="utf-8").splitlines())


def test_reviewed_recipe_shape_constraints(plan):
    result = recipe_constraints(plan)
    assert result["checked_by_model"] == {"ETSformer": 28, "SegRNN": 28, "TimeXer": 28, "Mamba": 38, "MambaSimple": 4}
    assert result["checked_recipes"] == 126
    assert result["violations"] == []
