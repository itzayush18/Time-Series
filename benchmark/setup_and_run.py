#!/usr/bin/env python3
"""
benchmark/setup_and_run.py
===========================
ONE script to rule them all.

Run on the GPU machine after cloning the repo. It will:
  1. Verify prerequisites (Python, torch, CUDA, PostgreSQL/Docker)
  2. Start the backend (docker-compose or local uvicorn)
  3. Seed the database (tasks, metrics, models, datasets)
  4. Verify everything is ready
  5. Run the benchmark sweep
  6. Upload results

Usage:
    # Full auto — does everything
    python benchmark/setup_and_run.py --all

    # Just check if everything is ready (no training)
    python benchmark/setup_and_run.py --verify

    # Just run benchmarks (backend already running, DB already seeded)
    python benchmark/setup_and_run.py --run

    # Just upload results (benchmarks already done)
    python benchmark/setup_and_run.py --upload
"""

import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

BENCHMARK_DIR = Path(__file__).parent.resolve()
REPO_ROOT = BENCHMARK_DIR.parent
BACKEND_DIR = REPO_ROOT / "backend"
TSL_DIR = BENCHMARK_DIR / "tsl"
RESULTS_FILE = BENCHMARK_DIR / "results" / "results.json"

# ─── Load Environment Variables ───────────────────────────────────────────────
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

# ─── Colors ───────────────────────────────────────────────────────────────────

def _green(s): return f"\033[92m{s}\033[0m"
def _red(s): return f"\033[91m{s}\033[0m"
def _yellow(s): return f"\033[93m{s}\033[0m"
def _bold(s): return f"\033[1m{s}\033[0m"

def ok(msg): print(f"  {_green('✓')} {msg}")
def fail(msg): print(f"  {_red('✗')} {msg}")
def warn(msg): print(f"  {_yellow('!')} {msg}")
def section(msg): print(f"\n{_bold('═══ ' + msg + ' ═══')}")


# ─── Step 1: Verify prerequisites ────────────────────────────────────────────

def verify_python():
    v = sys.version_info
    if v >= (3, 10):
        ok(f"Python {v.major}.{v.minor}.{v.micro}")
        return True
    fail(f"Python {v.major}.{v.minor} — need 3.10+")
    return False


def verify_torch():
    try:
        import torch
        ok(f"PyTorch {torch.__version__}")
        if torch.cuda.is_available():
            name = torch.cuda.get_device_name(0)
            mem = torch.cuda.get_device_properties(0).total_mem / 1e9
            ok(f"CUDA available — {name} ({mem:.1f} GB)")
            return True
        else:
            warn("CUDA not available — benchmarks will run on CPU (very slow)")
            return True  # still functional
    except ImportError:
        fail("PyTorch not installed")
        print("    Fix: pip install torch --index-url https://download.pytorch.org/whl/cu121")
        return False


def verify_tsl_submodule():
    run_py = TSL_DIR / "run.py"
    layers = TSL_DIR / "layers"
    exp = TSL_DIR / "exp"
    if run_py.exists() and layers.exists() and exp.exists():
        ok(f"TSL submodule at {TSL_DIR}")
        return True
    fail("TSL submodule not found or incomplete")
    print("    Fix: git submodule update --init --recursive")
    return False


def verify_datasets():
    dataset_dir = TSL_DIR / "dataset"
    required = {
        "Long-term": ["ETT-small/ETTh1.csv", "weather/weather.csv"],
        "Short-term": ["m4"],
        "Anomaly":    ["SMD", "MSL", "SMAP", "SWaT", "PSM"],
        "Classification": ["EthanolConcentration", "Heartbeat"],
    }
    all_ok = True
    for task, paths in required.items():
        found = 0
        for p in paths:
            if p == "SWaT":
                if (dataset_dir / "SWaT").exists() or (dataset_dir / "SWAT").exists():
                    found += 1
            elif (dataset_dir / p).exists():
                found += 1
        total = len(paths)
        if found == total:
            ok(f"{task} datasets: {found}/{total}")
        elif found > 0:
            warn(f"{task} datasets: {found}/{total} — some missing")
            all_ok = False
        else:
            fail(f"{task} datasets: 0/{total}")
            all_ok = False
    if not all_ok:
        print(f"    Fix: python benchmark/download_datasets.py")
        print(f"    Or manually download from: https://github.com/thuml/Time-Series-Library#get-started")
        print(f"    Extract to: {dataset_dir}")
    return all_ok


def verify_tsl_deps():
    """Check that key TSL dependencies are importable."""
    missing = []
    checks = [
        ("numpy", "numpy"),
        ("pandas", "pandas"),
        ("sklearn", "scikit-learn"),
        ("matplotlib", "matplotlib"),
        ("einops", "einops"),
        ("patoolib", "patool"),
        ("tqdm", "tqdm"),
        ("scipy", "scipy"),
    ]
    for mod, pkg in checks:
        try:
            __import__(mod)
        except ImportError:
            missing.append(pkg)
    if not missing:
        ok("TSL dependencies (numpy, pandas, sklearn, matplotlib, einops, patool, tqdm, scipy)")
        return True
    fail(f"Missing TSL dependencies: {', '.join(missing)}")
    print(f"    Fix: pip install {' '.join(missing)}")
    print("    Or:  pip install -r benchmark/requirements.txt")
    return False


def verify_backend_reachable(api_url):
    """Check if the FastAPI backend is responding."""
    try:
        import httpx
    except ImportError:
        fail("httpx not installed")
        print("    Fix: pip install httpx")
        return False
    try:
        r = httpx.get(f"{api_url}/health", timeout=5)
        if r.is_success:
            ok(f"Backend reachable at {api_url}")
            return True
        fail(f"Backend returned {r.status_code}")
        return False
    except Exception as e:
        fail(f"Backend not reachable at {api_url}: {e}")
        return False


def verify_db_seeded(api_url, token):
    """Check that tasks, metrics, models, and datasets exist in the DB."""
    import httpx
    headers = {"Authorization": f"Bearer {token}"}
    all_ok = True

    with httpx.Client(headers=headers, timeout=10, follow_redirects=True) as c:
        # Tasks
        r = c.get(f"{api_url}/tasks")
        if r.is_success:
            tasks = r.json()
            task_names = {t["name"] for t in tasks}
            required_tasks = {"long_term_forecasting", "short_term_forecasting",
                              "imputation", "anomaly_detection", "classification"}
            if required_tasks.issubset(task_names):
                ok(f"Tasks: {len(tasks)} ({', '.join(sorted(required_tasks))})")
            else:
                missing = required_tasks - task_names
                fail(f"Tasks missing: {missing}")
                all_ok = False
        else:
            fail(f"GET /tasks failed: {r.status_code}")
            all_ok = False

        # Datasets
        r = c.get(f"{api_url}/datasets")
        if r.is_success:
            ds = r.json()
            ds_names = {d["name"] for d in ds}
            key_datasets = {"ETTh1", "ETTh2", "Weather", "Traffic", "SMD", "MSL"}
            found = key_datasets & ds_names
            ok(f"Datasets: {len(ds)} total, key datasets present: {len(found)}/{len(key_datasets)}")
            missing = key_datasets - ds_names
            if missing:
                warn(f"  Missing key datasets: {missing}")
                print("    Fix: python benchmark/seed_datasets.py --api_url " + api_url)
                all_ok = False
        else:
            fail(f"GET /datasets failed: {r.status_code}")
            all_ok = False

        # Models
        r = c.get(f"{api_url}/models")
        if r.is_success:
            models = r.json()
            model_names = {m["name"] for m in models}
            key_models = {"iTransformer", "PatchTST", "DLinear", "Autoformer"}
            found = key_models & model_names
            ok(f"Models: {len(models)} total, key models present: {len(found)}/{len(key_models)}")
        else:
            fail(f"GET /models failed: {r.status_code}")
            all_ok = False

        # Task-metric config
        r = c.get(f"{api_url}/tasks/config")
        if r.is_success:
            configs = r.json()
            for cfg in configs:
                metrics = [m["name"] for m in cfg.get("metrics", [])]
                primary = cfg.get("primary_metric", "?")
                ok(f"  {cfg['name']:<28} metrics={metrics}  primary={primary}")
        else:
            warn(f"GET /tasks/config returned {r.status_code} — task-metric links may not be set")

    return all_ok


def get_token(api_url, username, password):
    import httpx
    r = httpx.post(f"{api_url}/auth/login",
                   json={"username": username, "password": password, "admin_login": True},
                   timeout=10)
    r.raise_for_status()
    return r.json()["access_token"]


# ─── Step 2: Seed the database ───────────────────────────────────────────────

def seed_database(api_url, username, password):
    """Run the backend seed and the benchmark dataset seed."""
    section("Seeding Database")

    # Check if backend already has tasks seeded (e.g. from Docker init / prod.sql)
    import httpx
    already_seeded = False
    try:
        r = httpx.get(f"{api_url}/tasks", timeout=5)
        if r.is_success and len(r.json()) >= 5:
            already_seeded = True
            ok("Core tasks already seeded in database")
    except Exception:
        pass

    if not already_seeded:
        # Step 2a: backend seed (tasks, metrics, users, mock models/datasets/results)
        print("\n  Running backend seed (uv run python -m app.seed) ...")
        result = subprocess.run(
            ["uv", "run", "python", "-m", "app.seed"],
            cwd=str(BACKEND_DIR),
            capture_output=True, text=True,
        )
        if result.returncode == 0:
            ok("Backend seed complete")
        else:
            # Maybe uv isn't available; try plain python
            warn("uv not found, trying plain python...")
            result = subprocess.run(
                [sys.executable, "-m", "app.seed"],
                cwd=str(BACKEND_DIR),
                capture_output=True, text=True,
            )
            if result.returncode == 0:
                ok("Backend seed complete (via python)")
            else:
                warn("Local backend seed could not run on host (might be running in Docker).")
                print("    If running Docker, run: docker compose exec backend python -m app.seed")

    # Step 2b: benchmark datasets (adds the 30 real benchmark datasets via API)
    print("\n  Running benchmark dataset seed (seed_datasets.py) ...")
    result = subprocess.run(
        [sys.executable, str(BENCHMARK_DIR / "seed_datasets.py"),
         "--api_url", api_url,
         "--username", username,
         "--password", password],
        capture_output=True, text=True,
    )
    if result.returncode == 0:
        ok("Benchmark datasets seeded")
        print(result.stdout)
    else:
        fail("Benchmark dataset seed failed")
        print(result.stderr[-500:] if result.stderr else result.stdout[-500:])
        return False

    return True


# ─── Step 3: Run benchmarks ──────────────────────────────────────────────────

def run_benchmarks(tasks, models, data_root):
    """Run the benchmark sweep."""
    section("Running Benchmarks")

    cmd = [
        sys.executable, str(BENCHMARK_DIR / "run_benchmark.py"),
        "--tasks", *tasks,
        "--models", *models,
        "--data_root", data_root,
    ]
    print(f"  Command: {' '.join(cmd[:10])} ...")
    print(f"  Tasks:   {tasks}")
    print(f"  Models:  {models}")
    print()

    # Run directly (not captured) so user sees live progress
    result = subprocess.run(cmd, cwd=str(BENCHMARK_DIR))
    if result.returncode == 0:
        ok("Benchmark sweep complete")
        return True
    fail(f"Benchmark exited with code {result.returncode}")
    return False


# ─── Step 4: Upload results ──────────────────────────────────────────────────

def upload_results(api_url, username, password, dry_run=False):
    """Upload collected results to the leaderboard API."""
    section("Uploading Results")

    if not RESULTS_FILE.exists():
        fail(f"No results file at {RESULTS_FILE}")
        return False

    results = json.loads(RESULTS_FILE.read_text())
    ok(f"Found {len(results)} result entries in {RESULTS_FILE}")

    cmd = [
        sys.executable, str(BENCHMARK_DIR / "upload_results.py"),
        "--api_url", api_url,
        "--username", username,
        "--password", password,
    ]
    if dry_run:
        cmd.append("--dry_run")
    cmd.append("--skip_errors")

    result = subprocess.run(cmd, cwd=str(BENCHMARK_DIR))
    if result.returncode == 0:
        ok("Upload complete")
        return True
    fail(f"Upload exited with code {result.returncode}")
    return False


# ─── CLI ──────────────────────────────────────────────────────────────────────

ALL_TASKS = ["long_term", "short_term", "imputation", "anomaly_detection", "classification"]

ALL_MODELS = [
    "iTransformer", "PatchTST", "TimesNet", "TimeMixer", "TSMixer", "DLinear",
    "Autoformer", "Informer", "FEDformer", "Nonstationary_Transformer",
    "Crossformer", "ETSformer", "Pyraformer", "Reformer", "Transformer",
    "LightTS", "MICN", "FreTS", "Koopa", "TiDE", "SegRNN", "MSGNet",
]


def main():
    parser = argparse.ArgumentParser(
        description="Setup, verify, run benchmarks, and upload results — one script."
    )

    # Actions
    parser.add_argument("--all", action="store_true",
                        help="Run everything: verify → seed → benchmark → upload")
    parser.add_argument("--verify", action="store_true",
                        help="Just check prerequisites and DB state")
    parser.add_argument("--seed", action="store_true",
                        help="Just seed the database")
    parser.add_argument("--run", action="store_true",
                        help="Just run benchmarks (assumes backend running + DB seeded)")
    parser.add_argument("--upload", action="store_true",
                        help="Just upload results to the leaderboard")
    parser.add_argument("--dry_run", action="store_true",
                        help="Upload in dry-run mode (show what would be posted)")

    # Config (defaults automatically populated from backend.env if present)
    parser.add_argument("--api_url", default=os.getenv("API_URL", "http://localhost:8000"))
    parser.add_argument("--username", default=os.getenv("SUPERADMIN_USERNAME", "superadmin"))
    parser.add_argument("--password", default=os.getenv("SUPERADMIN_PASSWORD", "zdDxf_Die3AdoORAHuTiJgBmWlEgzEE1"))
    parser.add_argument("--data_root", default=str(TSL_DIR / "dataset"))
    parser.add_argument("--tasks", nargs="+", default=ALL_TASKS, choices=ALL_TASKS)
    parser.add_argument("--models", nargs="+", default=ALL_MODELS)

    args = parser.parse_args()
    api_url = args.api_url.rstrip("/")

    if not any([args.all, args.verify, args.seed, args.run, args.upload]):
        parser.print_help()
        print(f"\n{_yellow('Hint')}: Start with --verify to check your setup, or --all to do everything.")
        sys.exit(0)

    # ── Verify ──
    if args.verify or args.all:
        section("Verifying Prerequisites")
        checks = [
            verify_python(),
            verify_torch(),
            verify_tsl_submodule(),
            verify_tsl_deps(),
            verify_datasets(),
        ]

        section("Verifying Backend & Database")
        backend_ok = verify_backend_reachable(api_url)
        checks.append(backend_ok)

        if backend_ok:
            try:
                token = get_token(api_url, args.username, args.password)
                ok(f"Auth: logged in as {args.username}")
                checks.append(verify_db_seeded(api_url, token))
            except Exception as e:
                fail(f"Auth failed: {e}")
                checks.append(False)

        section("Summary")
        passed = sum(checks)
        total = len(checks)
        if all(checks):
            print(f"\n  {_green('ALL CHECKS PASSED')} ({passed}/{total})")
            print(f"  Ready to run benchmarks!")
        else:
            print(f"\n  {_yellow(f'{passed}/{total} checks passed')}")
            print(f"  Fix the issues above before running benchmarks.")
            if args.verify and not args.all:
                sys.exit(1 if not all(checks) else 0)

    # ── Seed ──
    if args.seed or args.all:
        if not seed_database(api_url, args.username, args.password):
            fail("Seeding failed — stopping.")
            sys.exit(1)

    # ── Run ──
    if args.run or args.all:
        if not run_benchmarks(args.tasks, args.models, args.data_root):
            warn("Some benchmarks may have failed — check results.json for rc != 0 entries")

    # ── Upload ──
    if args.upload or args.all:
        upload_results(api_url, args.username, args.password, dry_run=args.dry_run)

    print()


if __name__ == "__main__":
    main()

