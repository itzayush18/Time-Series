# Time Series Leaderboard

A platform for comparing time series models across **forecasting, imputation, classification and anomaly detection**. Built with Next.js 16, FastAPI and PostgreSQL, with a separate GPU worker reproducing supported scripts from a pinned [Time-Series-Library](https://github.com/itzayush18/Time-Series-Library.git) checkout.

[Setup](#local-setup) · [Database](#database-workflow) · [Deployment](#docker-deployment) · [Benchmarks](#gpu-worker) · [Checks](#development-checks)

## Architecture

```mermaid
flowchart LR
    Browser(["Browser<br/>(Public · Member · Admin)"])

    subgraph Web["Website · CPU server"]
        UI["Next.js frontend<br/>leaderboards · account · admin queue"]
        API["FastAPI backend<br/>auth · catalogue · durable evaluation jobs"]
        DB[("PostgreSQL<br/>catalogue · results · accounts · evaluation_jobs")]
        Files[("Persistent uploads<br/>user models & datasets")]
        UI <-->|HTTP / JSON| API
        API <--> DB
        API <--> Files
    end

    R2[("Private Cloudflare R2<br/>benchmark dataset corpus")]

    subgraph Compute["Evaluation · GPU server"]
        Worker["Supervisor (evaluation_worker.py)<br/>polling · lease heartbeats · cache manager"]
        Cache[("SSD / NVMe dataset cache")]

        subgraph Sandbox["Sandboxed Docker container<br/>(--network none · read-only root · unprivileged)"]
            TSL["TSL runtime & adapters<br/>(submission_entrypoint.py)"]
            ModelCode["Mounted model<br/>(/input/submission.py)"]
            DataMount["Mounted data<br/>(/data)"]
            ModelCode --> TSL
            DataMount --> TSL
        end

        Cache --> DataMount
        Worker -->|spawns & monitors| Sandbox
        Sandbox -->|EVALUATION_RESULT| Worker
    end

    Browser <--> UI
    R2 -->|verified downloads| Cache
    API -->|stream model .py| Worker
    Worker -->|claim lease · heartbeat · upload report| API

    classDef app fill:#eff6ff,stroke:#2563eb,color:#172554
    classDef storage fill:#ecfdf5,stroke:#059669,color:#064e3b
    classDef compute fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95
    classDef sandbox fill:#fef2f2,stroke:#dc2626,color:#991b1b
    class UI,API app
    class DB,Files,R2,Cache storage
    class Worker compute
    class Sandbox,TSL,ModelCode,DataMount sandbox
```

The website reads stored results and manages durable evaluation jobs; evaluation runs separately on a dedicated GPU host. User proposals support uploads, audit trails and admin review. Approved Python models can be sent directly to the GPU worker queue to run against pinned evaluation recipes inside network-isolated, read-only Docker containers. Validated metrics remain private until an admin separately approves the evaluation results for leaderboard publication.

| Directory | Responsibility |
| --- | --- |
| [`backend/app/`](backend/app/) | API, authentication, storage and database commands |
| [`frontend/src/`](frontend/src/) | Pages, components and API client |
| [`benchmark/`](benchmark/) | Evaluation commands and protocol |
| `benchmark/tsl/` | Upstream TSL Git submodule |
| `prod.sql`, uploads, environment files | Private runtime data; transfer separately from source |

Backend request flow: **routes → services → repositories → ORM models**. Pydantic schemas validate requests and responses. Task metrics, guide content and site settings are database-backed.

## Local setup

Install **Python 3.12, uv, Node.js 22, npm and PostgreSQL**, including `psql` and `pg_dump` on your PATH. PostgreSQL 17 matches Docker; native dumps require a matching-major export client and the same or a newer destination server.

1. Copy `backend.env.example` to root `backend.env` and obtain the private root `prod.sql`.
2. Set `DATABASE_URL` to your local database and generate `ADMIN_SECRET_KEY` with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
3. Optionally set `SUPERADMIN_USERNAME`, `SUPERADMIN_PASSWORD` and `SUPERADMIN_EMAIL`. API startup creates the account or updates an existing superadmin's password. The password follows the signup policy; an empty value leaves accounts unchanged. Email is used only for creation. While configured, the environment password is reapplied on restart.

From `backend/`, seed **once into a new or empty database**, then start the API:

```sh
uv sync --frozen
uv run python -m app.db seed
uv run uvicorn app.main:app --reload
```

In another terminal, from `frontend/`:

```sh
npm ci
npm run dev
```

**Website:** http://localhost:3000 · **API docs:** http://localhost:8000/docs

The backend reads root `backend.env`; process variables take precedence. The frontend uses `NEXT_PUBLIC_API_URL` (default `http://localhost:8000`). API startup connects to the restored schema and optionally provisions the superadmin; schema/catalogue changes come from SQL during development.

## Accounts and admin workspace

Sign in at `/login` as a member, or choose **Admin** for an admin or superadmin account. Registration creates a member account. Protected routes verify access with the API, and expired sessions return to the requested page after sign-in. Signing out preserves interface preferences.

The `/account` workspace has **Profile**, **Datasets** and **Models** sections. Submission lists show your own contributions, review feedback and attachments, with search and status filters. Forms keep optional research details and formatted documentation in expandable sections. Uploads finish before submission; failed uploads or saves retain the draft. Model updates preserve existing documentation and return to review. Pending drafts can be deleted; approved models use a reviewed deletion request. Account sections are linked in the URL, and older account tab links still work.

Admins edit site content, manage model metadata and results, and review submissions. Only superadmins manage accounts and grant or remove admin access in **Accounts and access**. Superadmins also have the direct catalogue deletion permissions described by the API. Superadmin accounts cannot be demoted, deactivated or deleted, and another account cannot change their password. The API enforces these rules independently of the interface. Environment-managed superadmin passwords still follow the startup behavior above.

The admin dashboard links to pending dataset, model and deletion reviews. **Guide pages** edits the public page, task or shared dataset content; **Landing page** edits plain homepage text, and **Task Descriptions** edits short task summaries. Rich-text editors normalize the saved document through the same Tiptap schema as the draft. Undoing or reverting every edit returns the editor to **Saved** and clears the unsaved-change warning. The save response becomes the new baseline, including server sanitation. Save with the button or Ctrl/Cmd+S; use the preview and public-page link to check formatting.

## Database workflow

Run from `backend/`. All commands default to root `prod.sql` and `DATABASE_URL`:

```sh
uv run python -m app.db export
uv run python -m app.db verify --compare
```

Export saves schema, rows, constraints and sequence state, replacing the snapshot only after success. Verification restores into a disposable database, checks constraints and compares every row, schema object and sequence. It needs database-creation permission; pause writes during comparison. Export after changing content or environment-managed credentials.

To move servers, set `RESTORE_DATABASE_URL` to a fresh destination:

```sh
uv run python -m app.db seed --database-url-env RESTORE_DATABASE_URL
uv run python -m app.db verify --compare --database-url-env RESTORE_DATABASE_URL
```

Use `restore` instead of `seed` when the empty database already exists and your account cannot create databases. Restore refuses populated targets and uses one transaction. Use `--pg-bin /path/to/postgresql/bin` to select client binaries, or `--help` for options. For an existing deployment, restore into a new database, verify it and switch the API connection.

SQL contains private account/submission data and excludes source ownership/privileges. Back up local uploads and R2 objects separately, preserving their paths. Development has no migration files; introduce migrations before persistent server schema changes.

## Docker deployment

Transfer `prod.sql`, `backend.env` and required `uploads/` to the server. Set:

- `DATABASE_URL` with host `db`, and a matching `POSTGRES_PASSWORD` in the deployment environment.
- A production `ADMIN_SECRET_KEY` and actual frontend origins in `CORS_ALLOW_ORIGINS`.
- `NEXT_PUBLIC_API_URL` to your browser-accessible API address **at frontend build time**. Published images use the GitHub repository variable with that name.

```sh
docker compose up -d --build
docker compose ps
```

For published images, use `docker compose pull` followed by `docker compose up -d`. PostgreSQL imports `prod.sql` only on a fresh volume. Replacing the SQL file does not update an existing database. Database data persists in `postgres_data`; uploads mount from host `./uploads`. `docker compose down --volumes` deletes database data.

Export the container database without shell redirection:

```sh
docker compose exec db pg_dump -U postgres -d ts_leaderboard --no-owner --no-privileges --no-tablespaces --file=/tmp/leaderboard.sql
docker compose cp db:/tmp/leaderboard.sql ./prod.sql
docker compose exec db rm /tmp/leaderboard.sql
```

Use PostgreSQL clients in the `db` container for maintenance; the API image contains application dependencies.

## GPU worker

Run training on an allocated GPU machine. Keep the API and PostgreSQL on the CPU server, and cache R2 datasets on the worker's SSD/NVMe. Use scheduler-assigned GPUs on college clusters.

The [`tsl-scripts-v2` protocol](benchmark/protocol.json) pins TSL commit `4e938a1767106324dd753b2a44832bf870a0252e` and training seed `2021`. It plans **1,003 experiments across 27 models, 30 dataset labels and five tasks**, using **47 distinct dataset files**. These are supported upstream recipes, not completed results or every possible model/dataset combination. One experiment is one training configuration, including its lookback, horizon or mask rate. M4's six frequency groups count as six dataset labels and share four files.

| Task | Models | Dataset labels | Experiments | Dataset coverage |
| --- | ---: | ---: | ---: | --- |
| Long-term forecasting | 26 | 9 | 585 | ETTh1, ETTh2, ETTm1, ETTm2, ECL, Exchange, ILI, Traffic, Weather |
| Short-term forecasting | 17 | 6 | 101 | M4-Yearly, M4-Quarterly, M4-Monthly, M4-Weekly, M4-Daily, M4-Hourly |
| Imputation | 15 | 6 | 128 | ETTh1, ETTh2, ETTm1, ETTm2, ECL, Weather |
| Anomaly detection | 15 | 5 | 39 | SMD, MSL, SMAP, PSM, SWaT |
| Classification | 15 | 10 | 150 | EthanolConcentration, FaceDetection, Handwriting, Heartbeat, JapaneseVowels, PEMS-SF, SelfRegulationSCP1, SelfRegulationSCP2, SpokenArabicDigits, UWaveGestureLibrary |

The 27 planned models are Autoformer, Crossformer, DLinear, ETSformer, FEDformer, FiLM, Informer, KANAD, Koopa, LightTS, MICN, Mamba, MambaSimple, MultiPatchFormer, Nonstationary_Transformer, PAttn, PatchTST, Pyraformer, Reformer, SegRNN, TSMixer, TiDE, TimeMixer, TimeXer, TimesNet, Transformer and iTransformer. Per-task counts overlap; a model is not necessarily evaluated on every dataset in that task. `--plan` prints the exact coverage and reports 16 blocked script/reason entries, including WPMixer's source-edit requirements, unsupported shell helpers, malformed arguments, a missing model module, MambaSL checkpoint evaluation and a nonstandard M4 path. FiLM's four ECL forecasting recipes are excluded because `features=S` supplies one channel while its affine parameters use `enc_in=321`, broadcasting the input and output across 321 channels. Changing that recipe needs a reviewed protocol rather than an automatic setting correction. Helper-script rejection does not remove experiments already found in individual scripts. Zero-shot, augmentation and exogenous-script coverage require separate protocols.

The [benchmark coverage report](BENCHMARK_COVERAGE.md) lists the exact model/dataset combinations and run counts for each task, plus a dated runtime/results snapshot. Use `python benchmark/run_benchmark.py --plan` for current planned coverage.

| Task | Metrics | Primary metric |
| --- | --- | --- |
| Long-term forecasting | MSE, MAE | MSE |
| Short-term forecasting | SMAPE, MASE, OWA | SMAPE |
| Imputation | MSE, MAE | MSE |
| Classification | Accuracy | Accuracy |
| Anomaly detection | F1, Precision, Recall | F1 |

The worker requirements target **Linux x86_64, CPython 3.12 and glibc 2.28 or newer**, with **PyTorch `2.6.0+cu126`, Triton `3.2.0` (required by PyTorch), CXX11 ABI `True` and Mamba `2.2.6.post3`**. This combination passed Mamba CUDA forward/backward execution and the complete preflight on a Linux GPU worker. The requirements include the exact PyTorch and Mamba wheels with SHA-256 hashes, plus the pinned upstream requirements. This is a worker profile, not a Windows/macOS or backend installation. Transitive dependencies are still resolved at installation time; each run records the installed environment.

For this profile, use an administrator-approved NVIDIA driver **560.35.05 or newer**, the [CUDA 12.6 Update 3 driver level](https://docs.nvidia.com/cuda/archive/12.6.3/cuda-toolkit-release-notes/index.html#cuda-driver). Check the worker before installing:

```sh
uname -m
getconf GNU_LIBC_VERSION
nvidia-smi
```

The architecture must be `x86_64`; check the driver version in `nvidia-smi`. Its `CUDA Version` describes driver capability, not an installed CUDA toolkit. The prebuilt wheels supply CUDA runtime dependencies; a local `nvcc` toolkit is not required for this installation. Triton still compiles a small host helper at runtime and needs a **C compiler**. On Ubuntu/Debian, install it once, or ask the cluster administrator to provide an equivalent compiler module:

```sh
sudo apt-get update
sudo apt-get install -y build-essential
export CC="$(command -v gcc)"
```

From repository root on a **new GPU worker checkout**, create a dedicated environment and install the complete profile. Keep an existing working environment; the install command can also align its dependencies with this profile.

```sh
git submodule update --init benchmark/tsl
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r benchmark/requirements.txt
uv pip check --python .venv/bin/python
```

Use `.venv/bin/python` for every worker command so installation and execution use the same interpreter. Keep scheduler-assigned `CUDA_VISIBLE_DEVICES`. Installation needs network access to PyPI, the official PyTorch download host and GitHub releases; dataset downloads also need R2 access.

Run this small GPU check **before downloading data or starting training**. It checks the expected package/ABI combination, Mamba output and gradient execution:

```sh
.venv/bin/python - <<'PY'
from importlib.metadata import version
import torch

print("Torch:", torch.__version__)
print("CUDA:", torch.version.cuda)
print("CXX11 ABI:", torch._C._GLIBCXX_USE_CXX11_ABI)
print("Mamba:", version("mamba-ssm"))
assert torch.__version__ == "2.6.0+cu126"
assert torch.version.cuda == "12.6"
assert torch._C._GLIBCXX_USE_CXX11_ABI is True
assert version("mamba-ssm").split("+")[0] == "2.2.6.post3"

from mamba_ssm import Mamba

model = Mamba(d_model=16, d_state=16, d_conv=4, expand=2).cuda()
x = torch.randn(2, 64, 16, device="cuda", requires_grad=True)
y = model(x)
assert y.shape == x.shape
assert torch.isfinite(y).all()
y.square().mean().backward()
torch.cuda.synchronize()
assert x.grad is not None and torch.isfinite(x.grad).all()
print("Mamba CUDA forward/backward OK")
PY
```

Create private root `benchmark.env` from `benchmark.env.example` and configure `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, optional `R2_ENDPOINT`, `API_URL` and `BENCHMARK_API_TOKEN`. Workers load this file only; process variables take precedence and uploads currently require an admin token. Keep backend signing keys and database credentials off the worker.

Download datasets, verify the complete worker, then start experiments:

```sh
# Laptop-safe coverage inspection; no training or dataset access.
python benchmark/run_benchmark.py --plan
# Laptop-safe file presence and SHA-256 verification; requires the local corpus.
python benchmark/run_benchmark.py --verify-data

# GPU machine only.
.venv/bin/python benchmark/download_datasets.py
.venv/bin/python benchmark/run_benchmark.py --verify
# Example subset; omit the filters to run all 1,003 planned experiments.
.venv/bin/python benchmark/run_benchmark.py --tasks long_term --models TimesNet --datasets ETTh1
.venv/bin/python benchmark/upload_results.py --dry_run
.venv/bin/python benchmark/upload_results.py
```

Before any training, the runner checks that the selected task pipelines and model modules import and that CUDA can allocate a tensor. Expect `Dataset files, CUDA and selected model/task imports verified; no experiments started.` from `--verify`. The printed `blocked_scripts` and `models_without_planned_experiments` describe known coverage exclusions, not preflight failures. Neither preflight nor the small Mamba check establishes that every full training configuration fits GPU memory or completes successfully.

If setup fails, use the error to check the corresponding prerequisite:

| Error | Action |
| --- | --- |
| `No module named 'mamba_ssm'` | Install `benchmark/requirements.txt` into the same `.venv/bin/python` used to run the worker. Mamba is included in this profile. |
| `Failed to find C compiler` | Install/load GCC or Clang and set `CC` to that compiler's path. Python packages such as `ninja` do not install a C compiler. |
| `selective_scan_cuda ... undefined symbol`, particularly `__cxx11` | Check the printed Torch/CUDA/ABI values against the profile. Reinstall the matched wheels with `uv pip install --python .venv/bin/python --reinstall-package torch --reinstall-package mamba-ssm -r benchmark/requirements.txt`, then rerun the GPU check. |
| `nvcc was not found` or `bare_metal_version` during a Mamba build | The installer is attempting a source build. Use the requirements' prebuilt wheel with Linux x86_64/Python 3.12; an unpinned `pip install mamba-ssm` can take the source-build path. |
| Unsupported wheel/platform or a CUDA driver failure | Check Python 3.12, Linux x86_64, glibc and driver prerequisites before installing. Other hardware/software profiles need separate validation. |

Keep the Torch/Mamba pair together when rebuilding a worker. PyTorch's [2.6 CUDA 12.6 Linux build uses CXX11 ABI `True`](https://pytorch.org/blog/pytorch2-6/); the earlier `2.6.0+cu124` build used ABI `False` on the GPU PC. A wheel name containing `cu12torch2.6` alone does not establish binary compatibility. Source builds and a different CUDA/PyTorch stack require their own compatible toolkit, compiler and Mamba build.

Filters select existing recipes; for example, `--tasks long_term --models TimesNet --datasets ETTh1 --lookback 96` selects that model's four forecast horizons without overriding its training settings. `--plan`, `--verify-data` and `--verify` are mutually exclusive. Planning needs no datasets, API, PyTorch or GPU; file verification hashes the local corpus; worker verification additionally checks CUDA and imports. None of these modes trains a model. A full GPU run is still required to establish that a recipe completes successfully; dataset hashes verify identity, not data quality.

The downloader maps R2 `datasets/<relative path>` to `benchmark/tsl/dataset/<relative path>` with exact capitalization. Examples: `datasets/ETT-small/ETTh1.csv`, `datasets/weather/weather.csv`, `datasets/SMD/SMD_train.npy`, `datasets/SWaT/swat_train2.csv` and `datasets/Heartbeat/Heartbeat_TRAIN.ts`. M4 requires `datasets/m4/{M4-info.csv,training.npz,test.npz,submission-Naive2.csv}`; frequency-specific CSVs alone are insufficient. `--data_root` changes the local corpus root while preserving these relative paths. Downloads verify size and SHA-256, using remote checksum metadata when supplied. The worker refuses missing or empty required files and disables Hugging Face network fallback.

Runs record dataset/script hashes, settings, worker source hashes, installed packages, GPU visibility, logs and checkpoints under `benchmark/results/`. A tracked launcher applies narrow runtime adapters without changing `benchmark/tsl`: classification retains its dataset filename stem; variable-length M4 histories remain a list for NumPy 2; classification validation retains a singleton batch dimension; GPU selection preserves scheduler-provided `CUDA_VISIBLE_DEVICES` and uses logical GPU 0. These adapters are part of protocol v2 and its run identity. Upstream model architectures, hyperparameters, splits and metric definitions are preserved.

Experiments run sequentially under a checkout lock. Successful runs resume only when experiment identity matches and all required final test metrics are finite and valid; failed runs are retried. Worker-code changes produce new identities. Only successful results with complete provenance upload, and upload is a separate command. Concurrent workers need separate checkouts and output directories. Do not edit dataset files during verification or training.

Run `.venv/bin/python benchmark/run_benchmark.py` without filters for the complete plan. Results accumulate in `benchmark/results/results.json` after each experiment. Then run `.venv/bin/python benchmark/upload_results.py --dry_run` to validate the file offline and `.venv/bin/python benchmark/upload_results.py` to publish it through `API_URL` using `BENCHMARK_API_TOKEN` from root `benchmark.env`. The uploader creates missing models; datasets, tasks, metrics and task metric configuration must already exist in the API database. Repeating an upload updates matching experiment/metric rows. A dry run checks the file, not API connectivity or catalogue readiness.

To run **all long-term forecasting recipes only** (585 experiments, 26 models, nine dataset labels), use a dedicated result file. Run these commands from the repository root inside tmux on the GPU worker:

```sh
tmux new -s long-term-benchmarks
.venv/bin/python benchmark/run_benchmark.py --tasks long_term --verify
.venv/bin/python benchmark/run_benchmark.py --tasks long_term --results_file benchmark/results/long_term/results.json
```

Detach with Ctrl+B, then D; reattach with `tmux attach -t long-term-benchmarks`. Once results are ready, publish that same file:

```sh
.venv/bin/python benchmark/upload_results.py --results_file benchmark/results/long_term/results.json --dry_run
.venv/bin/python benchmark/upload_results.py --results_file benchmark/results/long_term/results.json
```

Set `API_URL` to the backend connected to your intended database and provide a valid admin `BENCHMARK_API_TOKEN` in root `benchmark.env`. Only successful, valid experiments upload. Reuse the same result file to resume; results in other output files are not automatically reused. Run only one worker per checkout.

The frontend reads results from the API, never from the worker's JSON file. Refresh the leaderboard or use **Refresh results** after uploading. Task pages expose individual experiments with dataset, lookback, horizon, mask rate, evaluation setup and metric filters, run fingerprints and CSV export. All published scores remain accessible when aggregate coverage differs. Aggregate rankings use identical conditions for every ranked model; if nobody covers the union of all conditions, the largest group with an identical coverage footprint defines the comparison. Selection uses coverage, never scores. Other models remain visible without a rank. Historical records without provenance are labelled and excluded from rankings, and previous reruns are available separately.

**Comparison rules and evaluation limits:** compare the same protocol, dataset file hashes, task, features/target, lookback, horizon, mask rate and metric definition. Keep software/hardware environments comparable and compare only common dataset coverage; do not select a model's easiest subsets or its best horizon. Upstream recipes use model-specific hyperparameters and training budgets, so this is recipe reproduction rather than an equal-budget tuning study. The protocol uses one training seed and does not estimate variance across seeds or guarantee identical CUDA arithmetic across machines.

Pinned upstream classification uses the TEST split for early stopping and normalizes splits independently. M4 similarly uses test outcomes for validation/early stopping. Their scores therefore are **not unbiased holdout estimates**; a train-only validation protocol would need a new protocol version and fresh runs for every compared model. Anomaly evaluation chooses thresholds from combined train/test reconstruction scores, uses recipe-specific anomaly ratios, and applies label-assisted point adjustment; report its F1 as **point-adjusted F1**, and do not compare it directly with unadjusted F1. Imputation masks are randomly sampled during the upstream evaluation and are not a saved common mask across models. M4 SMAPE/MASE/OWA are scored per frequency group against Naive2; they are not the upstream combined "Others" summary.

To upload a local corpus to R2 and link existing catalogue rows, run `uv run python -m app.r2_sync --source /path/to/datasets --dry-run` from `backend/`; inspect the plan, then omit `--dry-run` to sync. This command uses `backend.env`.

**Current limitations:** historical rows without provenance are legacy results; database verification does not establish benchmark correctness. Public leaderboards exclude these rows from rankings. The legacy overall API uses a provisional normalization; public comparisons keep each task's metric separate.

## Approved model evaluations

Upload forms list requirements and task-specific input/output guidance before a user selects a file. Models are limited to **2 MiB of UTF-8 Python source**; datasets remain limited to **500 MiB**. Server-side checks run without importing or executing uploaded code, and failed uploads are removed before a stored-file record is created. The response shows checks performed, inspection scope and warnings. Both submission types require at least one existing task; model names follow worker naming rules and dataset counts must be positive. Metadata-only proposals remain possible, but cannot be evaluated without an approved model file.

Model preflight parses Python 3.12 syntax and checks a top-level `Model` class, a constructor accepting the configuration, and a `forward` method accepting the four worker inputs (five for imputation). Relative imports are rejected. Inheritance, dependency availability, tensor shapes, GPU use and training behavior still need runtime review. Dataset preflight checks CSV/TSV headers and row widths over at most 2 MiB / 10,000 rows, rejects explicit non-finite numeric values in that sample, and reports empty cells. Small JSON files receive full syntax checks; large JSON/TXT receive only a text-sample check. ZIP/TAR.GZ/NPZ inspections check archive paths and limits (1,000 entries, 1 GiB expanded data, 200:1 compression), reject links/password protection, and never extract entries; binary formats receive signature checks only. These are not full content or scientific-validity checks. Users should document licenses, sources, units, timestamp/label meanings, missing-value handling and split boundaries. The server rechecks the attached bytes, checksum and final task selection on submission, including older uploads. Upload validation adds no database columns.

Users upload a single Python file exporting the upstream TSL `Model(configs)` class and the task's expected `forward` interface. The file must work with the pinned worker dependencies; accompanying files, package installation and network downloads are unsupported. Approval publishes the catalogue entry. In **Admin → Model Requests**, open an approved submission, choose a task, dataset and recipe under **GPU evaluation**, and click **Send to GPU worker**. Approval alone does not start training.

The 88 selectable recipes cover all five tasks and retain the settings parsed from the pinned TimesNet scripts. These are reference training settings for the submitted model, not a claim that its authors supplied that recipe. Review the complete configuration in the form. Incompatible models fail visibly. Additional datasets need a reviewed loader/recipe and an R2 catalogue mapping before they can be evaluated. Regenerate metadata after a reviewed protocol change with `python benchmark/export_recipes.py`; this parses scripts, reports unsupported upstream coverage, and writes `backend/app/evaluation_recipes.json` plus `evaluation_sources.json`. Submission source hashes normalize CRLF to LF so Windows and Linux checkouts agree; model upload and dataset hashes always cover the exact bytes. Rebuild the API and worker image together after changing these files. Old queued recipes must be cancelled and requeued if their recipe identity changed.

The queue requires the following additive table in the SQL-provisioned database. New development restores use the updated private `prod.sql`. For an existing database, back it up first, apply this DDL once during deployment (do not reset it), then export and run `app.db verify --compare` with writes paused. API startup does not create the table. Persistent server deployments should introduce the migration baseline described above before deploying schema changes.

```sql
CREATE TABLE "evaluation_jobs" (
    "uuid" UUID NOT NULL PRIMARY KEY,
    "status" VARCHAR(20) NOT NULL DEFAULT 'queued',
    "specification" JSONB NOT NULL,
    "lease_hash" VARCHAR(64),
    "lease_expires_at" TIMESTAMPTZ,
    "attempts" INT NOT NULL DEFAULT 0,
    "error" TEXT,
    "report_hash" VARCHAR(64),
    "result_payload" JSONB,
    "reviewed_at" TIMESTAMPTZ,
    "review_notes" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "requested_by_id" INT REFERENCES "users" ("id") ON DELETE SET NULL,
    "reviewed_by_id" INT REFERENCES "users" ("id") ON DELETE SET NULL,
    "submission_id" INT NOT NULL REFERENCES "model_submissions" ("id") ON DELETE CASCADE
);
CREATE INDEX "idx_evaluation__status_e676ec" ON "evaluation_jobs" ("status");
```

If the queue table from the earlier implementation already exists, apply only these additive result-review columns after backup, instead of the `CREATE TABLE` block:

```sql
ALTER TABLE "evaluation_jobs" ADD COLUMN "result_payload" JSONB;
ALTER TABLE "evaluation_jobs" ADD COLUMN "reviewed_at" TIMESTAMPTZ;
ALTER TABLE "evaluation_jobs" ADD COLUMN "review_notes" TEXT;
ALTER TABLE "evaluation_jobs" ADD COLUMN "reviewed_by_id" INT REFERENCES "users" ("id") ON DELETE SET NULL;
```

Set a dedicated random `EVALUATION_WORKER_TOKEN` of at least 32 characters in both the API's `backend.env` and the GPU supervisor's `benchmark.env`. It grants only the worker queue endpoints; it is neither an admin login nor the signing key. Use HTTPS for a remote `API_URL`. Keep database credentials, signing keys and admin passwords off the GPU machine. Give its R2 credentials read access only to the dataset bucket.

On a **dedicated Linux GPU worker** with NVIDIA Container Toolkit and Python 3.12, install the lightweight supervisor dependencies, build the training image, and run:

```sh
python -m pip install -r benchmark/requirements-supervisor.txt
docker build -f benchmark/Dockerfile.evaluation -t time-series-evaluation:local .
# benchmark.env: API_URL=https://your-api.example, EVALUATION_WORKER_TOKEN=...,
# EVALUATION_IMAGE=time-series-evaluation:local and the R2 configuration above.
python benchmark/evaluation_worker.py --preflight
python benchmark/evaluation_worker.py
# Process at most one queued job (useful for deployment verification):
python benchmark/evaluation_worker.py --once
```

Preflight checks API worker authentication and the result-review schema, R2 bucket access, matching API/image recipe identities, pinned runtime source hashes, a CUDA allocation and task imports. It runs automatically at supervisor startup and can be run alone with `--preflight`; it does not train a model or verify every dataset byte. The image build also checks runtime source hashes and installed dependency consistency. Passing preflight does not prove that every submitted model or full recipe will train successfully. Before enabling real submissions, queue a known compatible model on the actual GPU host, inspect its completed metrics, and approve that result through the normal review flow.

Run the supervisor under your process manager so it restarts after machine restarts. It polls every ten seconds; the API needs no inbound access to the GPU machine. Each job runs in a new container with a read-only root, no network, no credentials, an unprivileged user, dropped capabilities, a read-only model/dataset mount and disposable scratch space. Defaults are GPU 0, eight CPU cores, 32 GiB RAM, 24 GiB scratch, a six-hour training deadline and a 64 MiB log limit; adjust the worker flags for your hardware. Dataset preparation occurs before the training deadline. Use separate worker checkouts, state/cache directories and GPU assignments for concurrency. Uploaded Python is executable code: use a dedicated disposable host/VM without unrelated workloads; a Docker container is not a complete hostile multi-tenant security boundary.

Job claims use row locks with `SKIP LOCKED`. Heartbeats renew five-minute leases; there are at most three claimed attempts before an expired job fails. Cancellation prevents completion and stops the container at the next heartbeat (normally 30 seconds; transport failures can delay detection). Editing, rejecting, deleting or re-reviewing the model invalidates its outstanding job snapshot. Identical queued, running, awaiting-review and published requests are deduplicated; failed, cancelled or rejected evaluations can be queued again. Claim requests are not blindly retried after a lost response: their leases expire safely. Attempt-specific container names prevent an old worker from stopping a newer attempt.

The supervisor stores bounded logs and an atomic completion outbox under `benchmark/results/evaluation-worker/` (override with `--state`). Files containing the job lease token are owner-only. It retries pending reports before claiming more jobs and keeps `.delivered`/`.rejected` records for operator inspection; monitor and archive these files and the checksum-addressed dataset cache as part of worker storage maintenance. Cached dataset bytes are rehashed before reuse, then hard-linked into the job directory when possible (copied across filesystems); only the selected files are mounted read-only. A transient upload failure never replaces a successful report with a failed report. Expired/cancelled attempts cannot publish late results. A process lock prevents two supervisors from sharing one state directory. `--once` exits nonzero if the attempted evaluation fails. Logs are local to the worker, not a public API download.

Completion validates successful execution, the exact finite metric set, model/dataset hashes, dimensions, configuration and run identity, then stores the full report privately on `EvaluationJob` with status `awaiting_review`. It creates **no public `Result` rows**. In **Admin → Model Requests → GPU evaluation**, inspect the metrics, run ID and expandable configuration/provenance. Choose **Approve results and publish** or **Reject results**, optionally recording review notes. Approval revalidates the current model approval and result identity, then commits all metrics, reviewer/time/notes and the published job status in one transaction. Repeating the same completion or review is idempotent; conflicting decisions are refused. A rejected report remains private. Initial model approval and result approval are separate actions. Previously published results from older code are not retroactively hidden.

Only the trusted supervisor holds the worker credential; uploaded code never receives it. These checks establish traceability, not independent proof that arbitrary model code behaved honestly during scoring. Admins still need to review model behavior and scientific comparability.

Admin-approved results use the existing `/results` data source, so opening/reloading the task, model and overall leaderboard pages shows them. Submitted runs have a distinct `submission-v1` protocol identity and are included in aggregate cohort selection without being mixed with untouched upstream-model runs. Model hashes stay in provenance but do not split otherwise compatible submitted models into separate comparison groups. Ranking still requires the same dataset/conditions and compatible protocol/environment; incomplete or different-cohort coverage can appear as an unranked model with individual experiment results. Queue the remaining required recipes to build comparable coverage. The current overall page compares each task's primary-metric average; it does not blend different task metrics into a single public cross-task number. No live GPU execution or production database update is performed by the implementation checks on a development laptop.

## Development checks

From `frontend/`, run `npm run lint` and `npm run build`. From root, run `python benchmark/run_benchmark.py --plan` to inspect protocol coverage without training. On the GPU worker, `--verify-data` checks dataset files and hashes, and `--verify` additionally checks CUDA and selected model/task imports. These checks do not establish that every training recipe completes successfully. First-party automated test suites and temporary browser review artifacts were removed at the user’s request; avoid validation writes to application databases.

The public overview shows planned protocol coverage. `/leaderboard` links task rankings and `/leaderboard/overall` compares models across tasks. Task pages default to an overall ranking, with an optional dataset selection and an individual experiment view. Both views read `/tasks/config` and `/results`; individual records remain accessible even when no aggregate ranking is available. Each aggregate score averages the configured primary metric across the same dataset/setup/lookback/horizon/mask conditions, following the metric's direction. Protocols, environments and seeds stay separate. The reference cohort is chosen by complete-model coverage, then dataset/condition/model coverage and recency, without using metric values; when necessary, a shared coverage footprint defines the comparison as described above. Incomplete or incompatible models remain unranked; reruns use the latest recorded run per model and condition. Historical records are labelled and never substituted for benchmark scores with provenance.

The public header contains the single shared search input: it filters current listings and links to models, tasks, datasets, guides and papers. Paper research areas are limited to long-term forecasting, short-term forecasting, anomaly detection, classification and imputation. Legacy categories are interpreted from their labels and paper titles without rewriting the catalogue; unspecified forecasting horizons appear in both forecasting areas. Papers without task evidence remain in the unfiltered collection. Admin edits require choosing one of the five areas.

Repository instructions: [`AGENTS.md`](AGENTS.md) and [`frontend/AGENTS.md`](frontend/AGENTS.md).

Public documentation and editing: `/guide` is the guide directory, `/guide/datasets` lists published dataset records, and `/papers` displays the research papers managed in the admin panel. `/admin/pages` brings standalone pages, task guides and dataset guides into one content studio. Editors save to the same source the public page reads: `PageContent.content`, `Task.content` or `Dataset.content`. Dataset documentation is shared across tasks; editing its guide does not change its catalogue facts. Standalone pages have a publication checkbox; task and dataset visibility follows their existing catalogue rules.

The Tiptap editor, its Preview view, public guides and dataset submission review use the same document typography. Supported formatting includes headings, nested lists, links, text alignment, highlights, quotes, code blocks and tables. Start body sections with Heading 2; the page supplies its own title. Use **Preview** to check unsaved formatting, **Save changes** (Ctrl/⌘ + S) to persist it, then **View saved page** to open the public version. The editor shows unsaved changes and asks before leaving via a link or closing the tab. Failed saves retain the draft. All saved HTML still passes through the backend sanitizer. Homepage settings and short task descriptions are plain text; their admin forms link to the rich guide editor where applicable.
