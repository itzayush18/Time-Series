import type {
  BenchmarkProvenance,
  MetricConfig,
  ResultRead,
} from "@/services/api";

export interface BenchmarkRun {
  key: string;
  runId: string | null;
  model: string;
  dataset: string;
  task: string;
  lookback: number | null;
  horizon: number | null;
  maskRate: number | null;
  metrics: Record<string, number>;
  provenance: BenchmarkProvenance | null;
  setupKey: string;
  legacy: boolean;
  conflicts: boolean;
  createdAt: string;
}

function stable(value: unknown): string {
  if (value === undefined) return "null";
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

/** Short URL identifier only; not a cryptographic verification of provenance. */
function setupId(value: unknown): string {
  let first = 2166136261,
    second = 5381;
  for (const ch of stable(value)) {
    first = Math.imul(first ^ ch.charCodeAt(0), 16777619);
    second = Math.imul(second, 33) ^ ch.charCodeAt(0);
  }
  return (
    (first >>> 0).toString(16).padStart(8, "0") +
    (second >>> 0).toString(16).padStart(8, "0")
  );
}

function comparisonEnvironment(p: BenchmarkProvenance): unknown {
  // Uploaded model bytes identify the run, not the shared evaluation setup.
  return p.environment ? Object.fromEntries(
    Object.entries(p.environment).filter(([key]) => key !== "submission_sha256"),
  ) : undefined;
}

function setupIdentity(p: BenchmarkProvenance): unknown {
  const config = p.config ?? {};
  return {
    protocol: p.protocol,
    dataset_files: [...(p.dataset_files ?? [])].sort((a, b) =>
      a.path < b.path ? -1 : a.path > b.path ? 1 : 0,
    ),
    environment: comparisonEnvironment(p),
    seed: p.training_seed ?? p.protocol?.training_seed,
    features: config.features,
    target: config.target,
    frequency: config.freq,
    channels: [config.enc_in, config.dec_in, config.c_out],
    anomaly_ratio: config.anomaly_ratio,
  };
}

const hashPattern = /^[a-f0-9]{64}$/;

export function hasRunProvenance(row: ResultRead): boolean {
  const p = row.provenance;
  const taskName = (name: string) => name.replace(/_forecasting$/, "_forecast");
  return !!(
    row.run_id &&
    hashPattern.test(row.run_id) &&
    typeof p?.protocol?.name === "string" &&
    p.protocol.name.trim().length > 0 &&
    p.config &&
    p.config.model === row.model.name &&
    typeof p.config.task_name === "string" &&
    taskName(p.config.task_name) === taskName(row.task.name) &&
    (row.lookback_window === null ||
      p.config.seq_len === row.lookback_window) &&
    (row.prediction_horizon === null ||
      p.config.pred_len === row.prediction_horizon) &&
    (row.mask_rate == null || p.config.mask_rate === row.mask_rate) &&
    p.script_sha256 &&
    hashPattern.test(p.script_sha256) &&
    p.environment &&
    typeof p.environment === "object" &&
    !Array.isArray(p.environment) &&
    Array.isArray(p.dataset_files) &&
    p.dataset_files.length > 0 &&
    p.dataset_files.every(
      (file) =>
        file &&
        typeof file.path === "string" &&
        typeof file.sha256 === "string" &&
        hashPattern.test(file.sha256) &&
        typeof file.size === "number" &&
        Number.isFinite(file.size) &&
        file.size > 0,
    )
  );
}

/** Metrics are paired by run identity. Unidentified records remain individual rows. */
export function groupBenchmarkRuns(results: ResultRead[]): BenchmarkRun[] {
  const groups = new Map<string, BenchmarkRun>();
  for (const result of results) {
    if (!Number.isFinite(result.value)) continue;
    const legacy = !hasRunProvenance(result);
    const provenance = legacy ? null : (result.provenance ?? null);
    const config = provenance?.config;
    const lookback =
      result.lookback_window ??
      (result.task.name === "anomaly_detection" &&
      typeof config?.seq_len === "number"
        ? config.seq_len
        : null);
    const identity = [
      result.model.name,
      result.dataset.name,
      result.task.name,
      lookback,
      result.prediction_horizon,
      result.mask_rate ?? null,
    ];
    const key = legacy
      ? `legacy:${result.id}`
      : `${result.run_id}:${stable(identity)}`;
    let run = groups.get(key);
    if (!run) {
      run = {
        key,
        runId: legacy ? null : result.run_id!,
        model: result.model.name,
        dataset: result.dataset.name,
        task: result.task.name,
        lookback,
        horizon: result.prediction_horizon,
        maskRate: result.mask_rate ?? null,
        metrics: {},
        provenance,
        setupKey: legacy ? "legacy" : setupId(setupIdentity(provenance!)),
        legacy,
        conflicts: false,
        createdAt: result.created_at,
      };
      groups.set(key, run);
    }
    if (
      run.setupKey !== (legacy ? "legacy" : setupId(setupIdentity(provenance!)))
    )
      run.conflicts = true;
    if (
      result.metric.name in run.metrics &&
      run.metrics[result.metric.name] !== result.value
    )
      run.conflicts = true;
    run.metrics[result.metric.name] = result.value;
  }
  // A reused run ID with conflicting dimensions is not eligible for ranking.
  const ids = new Map<string, BenchmarkRun[]>();
  for (const run of groups.values()) {
    if (run.runId) ids.set(run.runId, [...(ids.get(run.runId) ?? []), run]);
  }
  for (const matching of ids.values())
    if (matching.length > 1)
      matching.forEach((run) => {
        run.conflicts = true;
      });
  return [...groups.values()];
}

export function sortBenchmarkRuns(
  runs: BenchmarkRun[],
  metric: MetricConfig,
): (BenchmarkRun & { rank: number | null })[] {
  const scopes = new Set(
    runs
      .filter((run) => !run.legacy)
      .map((run) =>
        stable([
          run.setupKey,
          run.task,
          run.dataset,
          run.lookback,
          run.horizon,
          run.maskRate,
        ]),
      ),
  );
  const eligible = (run: BenchmarkRun) =>
    scopes.size === 1 &&
    !run.legacy &&
    !run.conflicts &&
    Number.isFinite(run.metrics[metric.name]);
  const sorted = [...runs].sort((a, b) => {
    if (eligible(a) !== eligible(b)) return eligible(a) ? -1 : 1;
    if (eligible(a)) {
      const difference = metric.higher_is_better
        ? b.metrics[metric.name] - a.metrics[metric.name]
        : a.metrics[metric.name] - b.metrics[metric.name];
      if (difference) return difference;
    }
    return a.model.localeCompare(b.model) || a.key.localeCompare(b.key);
  });
  let rank = 0,
    previous: number | null = null;
  return sorted.map((run, index) => {
    if (!eligible(run)) return { ...run, rank: null };
    const value = run.metrics[metric.name];
    if (value !== previous) rank = index + 1;
    previous = value;
    return { ...run, rank };
  });
}

/** A repeat replaces an older result only within the same model and conditions. */
export function latestBenchmarkRuns(runs: BenchmarkRun[]): BenchmarkRun[] {
  const latest = new Map<string, BenchmarkRun>();
  for (const run of runs) {
    const key =
      run.legacy || run.conflicts
        ? run.key
        : stable([
            run.model,
            run.task,
            run.dataset,
            run.setupKey,
            run.lookback,
            run.horizon,
            run.maskRate,
          ]);
    const previous = latest.get(key);
    const time = (item: BenchmarkRun) => Date.parse(item.createdAt) || 0;
    if (
      !previous ||
      time(run) > time(previous) ||
      (time(run) === time(previous) && run.key.localeCompare(previous.key) > 0)
    ) {
      latest.set(key, run);
    }
  }
  return [...latest.values()];
}

export function setupLabel(run: BenchmarkRun): string {
  if (run.legacy) return "Historical records · no run provenance";
  const p = run.provenance;
  return [
    p?.protocol?.name,
    p?.protocol?.training_seed !== undefined
      ? `seed ${p.protocol.training_seed}`
      : null,
    p?.environment?.gpu,
    run.task === "anomaly_detection" && p?.config?.anomaly_ratio !== undefined
      ? `${p.config.anomaly_ratio}% anomaly ratio`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export interface OverallModelResult {
  model: string;
  rank: number | null;
  score: number | null;
  coverage: number;
  total: number;
}

export interface TaskLeaderboard {
  rows: OverallModelResult[];
  datasets: number;
  comparisons: number;
  sharedCoverage?: boolean;
}

/**
 * Average a task's primary metric across an identical set of benchmark cells.
 * A cell retains dataset bytes, input settings, lookback, horizon and mask rate.
 * Protocols, environments and seeds never mix. Choose the cohort with the most
 * complete model coverage, without looking at metric values. Partial models are
 * visible but unranked; a rerun replaces an older run rather than adding weight.
 */
export function overallTaskLeaderboard(
  runs: BenchmarkRun[],
  metric: MetricConfig,
  protocol: string,
): TaskLeaderboard {
  const cohorts = new Map<string, BenchmarkRun[]>();
  for (const run of runs) {
    if (
      run.legacy ||
      run.conflicts ||
      ![protocol, `${protocol}/submission-v1`].includes(run.provenance?.protocol?.name ?? "")
    )
      continue;
    const family = stable([
      run.task,
      run.provenance?.protocol,
      run.provenance ? comparisonEnvironment(run.provenance) : undefined,
      run.provenance?.training_seed ?? run.provenance?.protocol?.training_seed,
    ]);
    const familyRuns = cohorts.get(family) ?? [];
    familyRuns.push(run);
    cohorts.set(family, familyRuns);
  }
  const summaries = [...cohorts].map(([key, cohort]) => {
    const cells = new Set<string>();
    const models = new Map<string, Map<string, BenchmarkRun>>();
    for (const run of cohort) {
      const cell = stable([
        run.dataset,
        run.setupKey,
        run.lookback,
        run.horizon,
        run.maskRate,
      ]);
      cells.add(cell);
      const modelRuns =
        models.get(run.model) ?? new Map<string, BenchmarkRun>();
      const previous = modelRuns.get(cell);
      const time = (item: BenchmarkRun) => Date.parse(item.createdAt) || 0;
      if (
        !previous ||
        time(run) > time(previous) ||
        (time(run) === time(previous) &&
          run.key.localeCompare(previous.key) > 0)
      )
        modelRuns.set(cell, run);
      models.set(run.model, modelRuns);
    }
    // Different upstream recipes need not cover the union of every model's
    // conditions. If nobody does, select a coverage footprint shared by at
    // least two models, using coverage alone (never metric values).
    let comparisonCells = cells;
    const completeModel = [...models.values()].some((modelRuns) =>
      [...cells].every((cell) =>
        Number.isFinite(modelRuns.get(cell)?.metrics[metric.name]),
      ),
    );
    if (!completeModel) {
      const footprints = new Map<
        string,
        { cells: Set<string>; count: number }
      >();
      for (const modelRuns of models.values()) {
        const available = [...modelRuns]
          .filter(([, run]) => Number.isFinite(run.metrics[metric.name]))
          .map(([cell]) => cell)
          .sort();
        if (!available.length) continue;
        const signature = stable(available);
        const footprint = footprints.get(signature) ?? {
          cells: new Set(available),
          count: 0,
        };
        footprint.count++;
        footprints.set(signature, footprint);
      }
      const shared = [...footprints]
        .filter(([, item]) => item.count >= 2)
        .sort(
          ([aKey, a], [bKey, b]) =>
            b.count - a.count ||
            b.cells.size - a.cells.size ||
            aKey.localeCompare(bKey),
        )[0];
      if (shared) comparisonCells = shared[1].cells;
    }
    const rows: OverallModelResult[] = [...models].map(([model, modelRuns]) => {
      const values = [...comparisonCells]
        .map((cell) => modelRuns.get(cell))
        .filter((run): run is BenchmarkRun => !!run)
        .map((run) => run.metrics[metric.name])
        .filter(Number.isFinite);
      const complete = values.length === comparisonCells.size;
      const average = complete
        ? values.reduce((sum, value) => sum + value / comparisonCells.size, 0)
        : null;
      return {
        model,
        rank: null,
        score: average !== null && Number.isFinite(average) ? average : null,
        coverage: values.length,
        total: comparisonCells.size,
      };
    });
    rows.sort((a, b) => {
      if ((a.score === null) !== (b.score === null))
        return a.score === null ? 1 : -1;
      const difference =
        a.score === null || b.score === null
          ? 0
          : metric.higher_is_better
            ? b.score - a.score
            : a.score - b.score;
      return difference || a.model.localeCompare(b.model);
    });
    let rank = 0;
    let lastScore: number | null = null;
    rows.forEach((row, index) => {
      if (row.score === null) return;
      if (row.score !== lastScore) rank = index + 1;
      lastScore = row.score;
      row.rank = rank;
    });
    return {
      key,
      rows,
      datasets: new Set(
        cohort
          .filter((run) =>
            comparisonCells.has(
              stable([
                run.dataset,
                run.setupKey,
                run.lookback,
                run.horizon,
                run.maskRate,
              ]),
            ),
          )
          .map((run) => run.dataset),
      ).size,
      comparisons: comparisonCells.size,
      sharedCoverage: comparisonCells !== cells,
      complete: rows.filter((row) => row.rank !== null).length,
      latest: cohort.reduce(
        (latest, run) => Math.max(latest, Date.parse(run.createdAt) || 0),
        0,
      ),
    };
  });
  summaries.sort(
    (a, b) =>
      b.complete - a.complete ||
      b.datasets - a.datasets ||
      b.comparisons - a.comparisons ||
      b.rows.length - a.rows.length ||
      b.latest - a.latest ||
      a.key.localeCompare(b.key),
  );
  const selected = summaries[0];
  if (!selected) return { rows: [], datasets: 0, comparisons: 0 };
  const selectedModels = new Set(selected.rows.map((row) => row.model));
  const pendingModels = [
    ...new Set(
      summaries.flatMap((summary) => summary.rows.map((row) => row.model)),
    ),
  ]
    .filter((model) => !selectedModels.has(model))
    .sort((a, b) => a.localeCompare(b))
    .map((model) => ({
      model,
      rank: null,
      score: null,
      coverage: 0,
      total: selected.comparisons,
    }));
  return {
    rows: [...selected.rows, ...pendingModels],
    datasets: selected.datasets,
    comparisons: selected.comparisons,
    ...(selected.sharedCoverage ? { sharedCoverage: true } : {}),
  };
}

export function formatMetric(
  value: number | undefined,
  name: string,
  fractionAsPercent = true,
): string {
  if (value === undefined || !Number.isFinite(value)) return "—";
  if (fractionAsPercent && name.toLowerCase() === "accuracy")
    return `${(value * 100).toFixed(2)}%`;
  return value.toFixed(4);
}

export function resultsCSV(
  runs: BenchmarkRun[],
  metrics: MetricConfig[],
): string {
  const cells = (values: unknown[]) =>
    values
      .map((value) => {
        let text = value === null || value === undefined ? "" : String(value);
        if (typeof value === "string" && /^[=+\-@\t\r]/.test(text))
          text = `'${text}`;
        return `"${text.replaceAll('"', '""')}"`;
      })
      .join(",");
  return [
    cells([
      "model",
      "dataset",
      "task",
      "lookback",
      "horizon",
      "mask_rate",
      "protocol",
      "run_id",
      ...metrics.map((m) => m.name),
    ]),
    ...runs.map((run) =>
      cells([
        run.model,
        run.dataset,
        run.task,
        run.lookback,
        run.horizon,
        run.maskRate,
        run.provenance?.protocol?.name,
        run.runId,
        ...metrics.map((m) => run.metrics[m.name]),
      ]),
    ),
  ].join("\r\n");
}
