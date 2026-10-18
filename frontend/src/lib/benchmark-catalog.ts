import type { MetricConfig, TaskConfig, TaskSummary } from "@/services/api";

/** Planned coverage, not published results. Keep aligned with benchmark/protocol.json. */
export const PROTOCOL_SCOPE = {
  name: "tsl-scripts-v2",
  models: 27,
  datasets: 30,
  experiments: 1003,
};

export interface BenchmarkTask {
  name: string;
  title: string;
  description: string;
  datasets: string[];
  models: number | null;
  experiments: number | null;
  metrics: MetricConfig[];
  comparison: string;
  note: string;
}

const lower = (name: string): MetricConfig => ({
  name,
  higher_is_better: false,
  is_primary: name === "MSE" || name === "SMAPE",
});
const higher = (name: string): MetricConfig => ({
  name,
  higher_is_better: true,
  is_primary: name === "Accuracy" || name === "F1",
});

export const BENCHMARK_TASKS: BenchmarkTask[] = [
  {
    name: "long_term_forecasting",
    title: "Long-term forecasting",
    description: "Predict future values across multiple forecast horizons.",
    datasets: [
      "ETTh1",
      "ETTh2",
      "ETTm1",
      "ETTm2",
      "ECL",
      "Exchange",
      "ILI",
      "Traffic",
      "Weather",
    ],
    models: 26,
    experiments: 585,
    metrics: [lower("MSE"), lower("MAE")],
    comparison: "Compare the same dataset, lookback and forecast horizon.",
    note: "Horizons are time steps, not hours. Their duration depends on the dataset frequency.",
  },
  {
    name: "short_term_forecasting",
    title: "Short-term forecasting",
    description: "Forecast the six frequency groups of the M4 collection.",
    datasets: [
      "M4-Yearly",
      "M4-Quarterly",
      "M4-Monthly",
      "M4-Weekly",
      "M4-Daily",
      "M4-Hourly",
    ],
    models: 17,
    experiments: 101,
    metrics: [lower("SMAPE"), lower("MASE"), lower("OWA")],
    comparison: "Choose an M4 frequency group and its forecast horizon.",
    note: "M4 scores are per frequency group, with Naive2 as the baseline. The pinned recipes use test data for early stopping.",
  },
  {
    name: "imputation",
    title: "Imputation",
    description: "Reconstruct missing observations at different mask rates.",
    datasets: ["ETTh1", "ETTh2", "ETTm1", "ETTm2", "ECL", "Weather"],
    models: 15,
    experiments: 128,
    metrics: [lower("MSE"), lower("MAE")],
    comparison:
      "Match the dataset, sequence length and proportion of missing values.",
    note: "Mask rate is the fraction of hidden observations. Evaluation masks are sampled independently in the pinned recipes.",
  },
  {
    name: "anomaly_detection",
    title: "Anomaly detection",
    description: "Identify unusual behavior in multivariate time series.",
    datasets: ["SMD", "MSL", "SMAP", "PSM", "SWaT"],
    models: 15,
    experiments: 39,
    metrics: [higher("F1"), higher("Precision"), higher("Recall")],
    comparison: "Match the dataset, evaluation protocol and input window.",
    note: "The pinned protocol reports point-adjusted F1. It uses label-assisted point adjustment and thresholds from combined train/test scores.",
  },
  {
    name: "classification",
    title: "Classification",
    description: "Assign a class to a complete time-series sequence.",
    datasets: [
      "EthanolConcentration",
      "FaceDetection",
      "Handwriting",
      "Heartbeat",
      "JapaneseVowels",
      "PEMS-SF",
      "SelfRegulationSCP1",
      "SelfRegulationSCP2",
      "SpokenArabicDigits",
      "UWaveGestureLibrary",
    ],
    models: 15,
    experiments: 150,
    metrics: [higher("Accuracy")],
    comparison: "Compare accuracy on the same dataset and evaluation protocol.",
    note: "The pinned classification recipes use the test split for early stopping. These scores are not unbiased holdout estimates.",
  },
];

/** Resolve route aliases while preserving the task's actual API spelling. */
export function resolveTaskName(
  configs: TaskConfig[],
  requested: string,
): string {
  const key = (name: string) =>
    name
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
  return (
    configs.find((task) => task.name === requested)?.name ??
    configs.find((task) => key(task.name) === key(requested))?.name ??
    BENCHMARK_TASKS.find((task) => key(task.name) === key(requested))?.name ??
    requested
  );
}

export function benchmarkTasks(
  configs: TaskConfig[],
  summaries: TaskSummary[] = [],
): BenchmarkTask[] {
  const names = [
    ...new Set([
      ...BENCHMARK_TASKS.map((t) => t.name),
      ...configs.map((t) => t.name),
      ...summaries.map((t) => t.task_name),
    ]),
  ];
  return names.map((name) => {
    const known = BENCHMARK_TASKS.find((t) => t.name === name);
    const config = configs.find((t) => t.name === name);
    const summary = summaries.find((t) => t.task_name === name);
    const metrics = config
      ? [...config.metrics].sort(
          (a, b) =>
            Number(b.name === config.primary_metric) -
            Number(a.name === config.primary_metric),
        )
      : (known?.metrics ?? []);
    return {
      name,
      title:
        known?.title ??
        name.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      description:
        config?.description ||
        summary?.description ||
        known?.description ||
        "Explore datasets and compare recorded experiment results.",
      datasets: known?.datasets ?? [],
      models: known?.models ?? null,
      experiments: known?.experiments ?? null,
      metrics,
      comparison:
        known?.comparison ??
        "Match the dataset and experimental settings before comparing results.",
      note:
        known?.note ??
        "Metric definitions and ranking direction follow this task’s configuration.",
    };
  });
}
