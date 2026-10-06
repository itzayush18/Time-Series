# benchmark/

This folder contains everything needed to evaluate time-series models on the GPU machine
and upload results to the leaderboard.

## Directory structure

```
benchmark/
├── tsl/                    ← Time-Series-Library (git submodule)
│   ├── run.py              ← TSL's entry point (don't modify)
│   ├── models/             ← TSL model implementations
│   ├── layers/             ← shared building blocks
│   ├── data_provider/      ← data loaders
│   ├── exp/                ← training / evaluation pipelines
│   ├── utils/              ← metrics, tools
│   └── dataset/            ← ★ put your data files here
│
├── run_benchmark.py        ← runs TSL sweeps, saves results/results.json
├── upload_results.py       ← POSTs results.json to your leaderboard API
├── seed_datasets.py        ← creates all 30 dataset records in the DB
├── download_datasets.py    ← auto-downloads benchmark datasets (gdown)
├── requirements.txt        ← pip deps for the GPU machine
└── results/
    └── results.json        ← auto-created, append-safe, resumable
```

---

## Step-by-step GPU machine setup

### 1. Clone the repo with submodules

```bash
git clone --recurse-submodules https://github.com/YOUR_ORG/YOUR_REPO.git
# Or if already cloned:
git submodule update --init --recursive
```

### 2. Create a Python environment (Python 3.10+)

```bash
conda create -n ts-bench python=3.10 -y
conda activate ts-bench
pip install -r benchmark/requirements.txt
```

> **CUDA**: install PyTorch with CUDA first:
> ```bash
> pip install torch --index-url https://download.pytorch.org/whl/cu121
> ```

### 3. Download the benchmark datasets from Cloudflare R2

Ensure `backend.env` contains your R2 credentials, then run:

```bash
cd benchmark
python download_datasets.py
```

This will automatically connect to your Cloudflare R2 bucket (`time-series`) and download all 76 datasets directly into `benchmark/tsl/dataset/`. If you re-run it, it skips already downloaded files.

Expected layout inside `benchmark/tsl/dataset/`:

```
dataset/
├── ETT-small/         ETTh1.csv  ETTh2.csv  ETTm1.csv  ETTm2.csv
├── weather/           weather.csv
├── exchange_rate/     exchange_rate.csv
├── traffic/           traffic.csv
├── illness/           national_illness.csv
├── m4/                (M4 competition files)
├── SMD/               (server machine anomaly)
├── MSL/               (NASA anomaly)
├── SMAP/              (NASA anomaly)
├── SWaT/              (water treatment anomaly)
├── PSM/               (eBay server anomaly)
├── EthanolConcentration/
├── FaceDetection/
├── Handwriting/
├── Heartbeat/
├── JapaneseVowels/
├── PEMS-SF/
├── SelfRegulationSCP1/
├── SelfRegulationSCP2/
├── SpokenArabicDigits/
└── UWaveGestureLibrary/
```

### 4. Seed the 30 datasets into your leaderboard DB

Run this **once** against your running backend:

```bash
cd benchmark
python seed_datasets.py \
    --api_url  http://YOUR_BACKEND_HOST:8000 \
    --username superadmin \
    --password ChangeMe123!
```

### 5. Run the benchmark sweep

```bash
cd benchmark

# All tasks, all models (full sweep — takes hours/days):
python run_benchmark.py --data_root ./tsl/dataset

# Subset: specific tasks and models
python run_benchmark.py \
    --tasks long_term imputation \
    --models iTransformer PatchTST TimesNet DLinear \
    --data_root ./tsl/dataset
```

Results accumulate in `results/results.json`. **The script is resumable** —
if it crashes, re-run and it skips already-finished experiments.

Progress is printed to stdout. Each line looks like:

```
>>> python run.py --task_name long_term_forecast --model iTransformer ...
[OK]  iTransformer
```

### 6. Upload results to the leaderboard

```bash
cd benchmark
python upload_results.py \
    --api_url  http://YOUR_BACKEND_HOST:8000 \
    --username superadmin \
    --password ChangeMe123!

# Dry run first (shows what would be posted, doesn't POST):
python upload_results.py --api_url http://localhost:8000 --dry_run

# Skip individual errors and keep going:
python upload_results.py --api_url http://localhost:8000 --skip_errors
```

---

## Running a single model manually

```bash
cd benchmark/tsl

python run.py \
    --task_name  long_term_forecast \
    --is_training 1 \
    --model_id   ETTh1_96 \
    --model      iTransformer \
    --data       ETTh1 \
    --root_path  ./dataset/ETT-small \
    --data_path  ETTh1.csv \
    --features   M \
    --freq       h \
    --seq_len    96 \
    --label_len  48 \
    --pred_len   96 \
    --enc_in     7 \
    --dec_in     7 \
    --c_out      7 \
    --d_model    512 \
    --d_ff       512 \
    --e_layers   3 \
    --n_heads    8 \
    --batch_size 32 \
    --train_epochs 10 \
    --itr        1
```

---

## Tips

| Situation | What to do |
|---|---|
| OOM (out of memory) | Reduce `--batch_size` to 16 or 8 in `MODEL_DEFAULTS` inside `run_benchmark.py` |
| Skip a model | Use `--models` to list only the ones you want |
| One task at a time | `--tasks long_term` (then run again with `--tasks short_term`, etc.) |
| Model import error | That model may need a special package (e.g. Mamba needs `mamba-ssm`) — check TSL README |
| Upload to remote DB | Set `--api_url https://your-production-domain.com` |

---

## Model name mapping

TSL model names (used in `--model`) must match exactly. The ones already
implemented in your `backend/app/ts_models/` are:

| Leaderboard name | TSL `--model` value |
|---|---|
| iTransformer | `iTransformer` |
| PatchTST | `PatchTST` |
| TimesNet | `TimesNet` |
| TimeMixer | `TimeMixer` |
| TSMixer | `TSMixer` |
| DLinear | `DLinear` |
| Autoformer | `Autoformer` |
| Informer | `Informer` |
| FEDformer | `FEDformer` |
| Non-stationary Transformer | `Nonstationary_Transformer` |
| Crossformer | `Crossformer` |
| ETSformer | `ETSformer` |
| Pyraformer | `Pyraformer` |
| Reformer | `Reformer` |
| Transformer | `Transformer` |
| LightTS | `LightTS` |
| MICN | `MICN` |
| SCINet | `SCINet` |
| FiLM | `FiLM` |
| FreTS | `FreTS` |
| Koopa | `Koopa` |
| TiDE | `TiDE` |
| SegRNN | `SegRNN` |
| MSGNet | `MSGNet` |
| WPMixer | `WPMixer` |
| Mamba | `Mamba` |
