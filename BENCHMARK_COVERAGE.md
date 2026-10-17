# Benchmark task, model and dataset coverage

Reference snapshot: **17 October 2026**. Protocol **tsl-scripts-v2**; upstream TSL commit `4e938a1767106324dd753b2a44832bf870a0252e`; training seed `2021`.

The default command schedules **1,003 separate training/evaluation runs**, executed **one after another**: **27 models, 30 dataset labels and 5 tasks**. Each horizon, mask rate or other recipe configuration requires another run. These counts describe planned experiments, not completed results or every possible model/dataset combination.

Models grouped in the same table row have identical dataset coverage. **Runs/model applies to each model individually.** Setup and worker commands remain in the [root README](README.md#gpu-worker).

## Overall coverage

| Task | Models | Dataset labels | Runs |
| --- | ---: | ---: | ---: |
| Long-term forecasting | 26 | 9 | 585 |
| Short-term forecasting | 17 | 6 | 101 |
| Imputation | 15 | 6 | 128 |
| Anomaly detection | 15 | 5 | 39 |
| Classification | 15 | 10 | 150 |
| **Total** | **27 distinct** | **30 distinct** | **1,003** |

Per-task model counts overlap. M4's six frequency groups count as six dataset labels.

## Long-term forecasting: 585 runs

The nine datasets are **ETTh1, ETTh2, ETTm1, ETTm2, ECL, Exchange, ILI, Traffic and Weather**. **ETT datasets** below means all four ETT datasets.

| Models | Datasets | Runs/model |
| --- | --- | ---: |
| Autoformer, MICN, Nonstationary_Transformer, PatchTST, TimesNet, Transformer | All nine | 36 |
| Crossformer | All nine; only one accepted configuration for ILI | 33 |
| DLinear, ETSformer, FEDformer, Informer, LightTS, Reformer | ECL, ETTh1 | 8 |
| FiLM | All nine except ECL | 32 |
| Koopa | All nine except Weather | 32 |
| Mamba, Pyraformer | All nine except ILI | 32 |
| MambaSimple, PAttn, TiDE | ETTh1 | 4 |
| MultiPatchFormer | ECL, ETTh1, ETTm1, Traffic, Weather | 20 |
| SegRNN, TSMixer, TimeMixer, TimeXer | All four ETT datasets, ECL, Traffic, Weather | 28 |
| iTransformer | ECL, ETTh2, Traffic, Weather | 16 |

Except for Crossformer/ILI, each listed model-dataset combination has **four configurations**, generally different forecast horizons.

## Short-term forecasting: 101 runs

M4 uses six frequency groups: **Daily, Hourly, Monthly, Quarterly, Weekly and Yearly**.

| Models | M4 groups | Runs/model |
| --- | --- | ---: |
| Autoformer, Crossformer, DLinear, FEDformer, FiLM, Informer, LightTS, MICN, Mamba, Nonstationary_Transformer, Pyraformer, Reformer, TimeMixer, TimesNet, Transformer, iTransformer | All six | 6 |
| ETSformer | All except Monthly | 5 |

## Imputation: 128 runs

Every listed model-dataset combination runs at **four mask rates: 12.5%, 25%, 37.5% and 50%**.

| Models | Datasets | Runs/model |
| --- | --- | ---: |
| Autoformer, TimesNet, Transformer | All four ETT datasets, ECL, Weather | 24 |
| Crossformer, FiLM, Nonstationary_Transformer, TiDE | ETTh1 | 4 |
| DLinear | ECL, ETTh1 | 8 |
| ETSformer, FEDformer, Informer, LightTS, Pyraformer, Reformer | ECL | 4 |
| iTransformer | ECL, ETTh2 | 8 |

## Anomaly detection: 39 runs

| Models | Datasets | Runs/model |
| --- | --- | ---: |
| Autoformer, KANAD, Transformer | MSL, PSM, SMAP, SMD, SWaT | 5 |
| Crossformer, ETSformer, FEDformer, FiLM, Informer, LightTS, MICN, Pyraformer, Reformer, iTransformer | MSL | 1 |
| DLinear | MSL, PSM | 2 |
| TimesNet | MSL, PSM, SMAP, SMD, SWaT | 12 |

TimesNet has **eight configurations for SWaT**, plus one each for the other four datasets.

## Classification: 150 runs

These **15 models each run on all 10 datasets**, giving **150 runs**.

**Models:** Autoformer, Crossformer, DLinear, ETSformer, FEDformer, FiLM, Informer, LightTS, MICN, PatchTST, Pyraformer, Reformer, TimesNet, Transformer and iTransformer.

**Datasets:** EthanolConcentration, FaceDetection, Handwriting, Heartbeat, JapaneseVowels, PEMS-SF, SelfRegulationSCP1, SelfRegulationSCP2, SpokenArabicDigits and UWaveGestureLibrary.

## Runtime and results snapshot

At inspection on **17 October 2026**, the local copy of `benchmark/results/results.json` contained **48 finished attempts** whose recorded durations totaled approximately **15 hours**. Individual successful runs ranged from approximately **1.7 minutes to 2 hours 23 minutes**. These early results are insufficient for a reliable overall completion estimate.

That snapshot contained **42 successes and 6 failures**: **2 Crossformer/ECL runs and all 4 ETSformer/ECL runs failed**. Their `run.log` files need inspection to identify the causes; passing preflight did not guarantee successful training.

This is a dated snapshot, not live GPU-worker status. Use the worker's current results and logs for progress, and `python benchmark/run_benchmark.py --plan` for current planned coverage. Evaluation settings and comparison limits are documented in the [root README](README.md#gpu-worker).
