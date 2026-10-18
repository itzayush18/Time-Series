// node --experimental-strip-types --test src/lib/benchmark-results.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  groupBenchmarkRuns,
  hasRunProvenance,
  sortBenchmarkRuns,
  resultsCSV,
  formatMetric,
  overallTaskLeaderboard,
} from "./benchmark-results.ts";
import { benchmarkTasks, resolveTaskName } from "./benchmark-catalog.ts";

const hash = (letter) => letter.repeat(64);
let nextId = 0;
function record({
  run = "a",
  model = "DLinear",
  horizon = 96,
  metric = "MSE",
  value = 0.2,
  dataset = "ETTh1",
  ...overrides
} = {}) {
  return {
    id: ++nextId,
    value,
    prediction_horizon: horizon,
    lookback_window: 96,
    mask_rate: null,
    run_id: hash(run),
    created_at: "2026-10-17T00:00:00Z",
    model: { name: model },
    dataset: { name: dataset },
    task: { name: "long_term_forecasting" },
    metric: { name: metric, higher_is_better: false },
    provenance: {
      protocol: {
        name: "tsl-scripts-v2",
        training_seed: 2021,
        tsl_commit: "pinned",
      },
      config: {
        model,
        task_name: "long_term_forecast",
        seq_len: 96,
        pred_len: horizon,
        features: "M",
        target: "OT",
      },
      script_sha256: hash("c"),
      dataset_files: [
        { path: "ETT-small/ETTh1.csv", size: 100, sha256: hash("d") },
      ],
      environment: { gpu: "Test GPU", packages: { torch: "2.6.0+cu126" } },
    },
    ...overrides,
  };
}
const mse = { name: "MSE", higher_is_better: false, is_primary: true };

test("metrics from one run pair together without overwriting a different horizon", () => {
  const rows = groupBenchmarkRuns([
    record(),
    record({ metric: "MAE", value: 0.3 }),
    record({ run: "b", horizon: 192, value: 0.4 }),
  ]);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.find((row) => row.horizon === 96).metrics, {
    MSE: 0.2,
    MAE: 0.3,
  });
  assert.deepEqual(rows.find((row) => row.horizon === 192).metrics, {
    MSE: 0.4,
  });
});

test("different seeds, environments, dataset bytes and input features form separate setups", () => {
  for (const change of [
    (row) => {
      row.provenance.protocol.training_seed = 42;
    },
    (row) => {
      row.provenance.environment.gpu = "Another GPU";
    },
    (row) => {
      row.provenance.dataset_files[0].sha256 = hash("e");
    },
    (row) => {
      row.provenance.config.features = "MS";
    },
    (row) => {
      row.provenance.config.anomaly_ratio = 2;
    },
  ]) {
    const first = record();
    const second = record({ run: "b" });
    change(second);
    const runs = groupBenchmarkRuns([first, second]);
    assert.notEqual(runs[0].setupKey, runs[1].setupKey);
  }
});

test("mask rates remain distinct even for the same model and dataset", () => {
  const first = record({ mask_rate: 0.125 });
  const second = record({ run: "b", mask_rate: 0.5 });
  for (const row of [first, second])
    row.provenance.config.mask_rate = row.mask_rate;
  const runs = groupBenchmarkRuns([first, second]);
  assert.deepEqual(
    runs.map((run) => run.maskRate),
    [0.125, 0.5],
  );
  assert.ok(sortBenchmarkRuns(runs, mse).every((run) => run.rank === null));
});

test("historical metric records are not paired or ranked", () => {
  const runs = groupBenchmarkRuns([
    record({ run_id: null, provenance: null }),
    record({ metric: "MAE", run_id: null, provenance: null }),
  ]);
  assert.equal(runs.length, 2);
  assert.ok(runs.every((run) => run.legacy));
  assert.ok(sortBenchmarkRuns(runs, mse).every((run) => run.rank === null));
});

test("malformed optional provenance stays unranked without crashing the explorer", () => {
  for (const files of [
    "invalid",
    [null],
    [{ path: "data.csv", size: 100, sha256: 123 }],
  ]) {
    const item = record();
    item.provenance.dataset_files = files;
    assert.equal(hasRunProvenance(item), false);
    const [run] = groupBenchmarkRuns([item]);
    assert.equal(run.legacy, true);
    assert.equal(run.provenance, null);
  }
  assert.equal(formatMetric(95, "Accuracy", false), "95.0000");
});

test("conflicting metric records cannot produce a ranked score", () => {
  const runs = groupBenchmarkRuns([
    record({ value: 0.2 }),
    record({ value: 0.1 }),
  ]);
  assert.equal(runs.length, 1);
  assert.equal(runs[0].conflicts, true);
  assert.equal(sortBenchmarkRuns(runs, mse)[0].rank, null);
});

test("a reused run ID with conflicting dimensions is excluded from ranking", () => {
  const runs = groupBenchmarkRuns([record(), record({ horizon: 192 })]);
  assert.equal(runs.length, 2);
  assert.ok(runs.every((run) => run.conflicts));
});

test("ranking respects metric direction, ties and missing primary values", () => {
  const runs = groupBenchmarkRuns([
    record({ run: "a", model: "Model A", value: 0.3 }),
    record({ run: "b", model: "Model B", value: 0.1 }),
    record({ run: "c", model: "Model C", value: 0.1 }),
    record({ run: "d", model: "Model D", metric: "MAE" }),
  ]);
  assert.deepEqual(
    sortBenchmarkRuns(runs, mse).map((run) => [run.model, run.rank]),
    [
      ["Model B", 1],
      ["Model C", 1],
      ["Model A", 3],
      ["Model D", null],
    ],
  );
  assert.equal(
    sortBenchmarkRuns(runs, { ...mse, higher_is_better: true })[0].model,
    "Model A",
  );
});

test("different horizons cannot be pooled into a ranking", () => {
  const runs = groupBenchmarkRuns([
    record(),
    record({ run: "b", horizon: 192 }),
  ]);
  assert.ok(sortBenchmarkRuns(runs, mse).every((run) => run.rank === null));
});

test("provenance with inconsistent model, task or experiment fields is not accepted", () => {
  const row = record();
  assert.equal(hasRunProvenance(row), true);
  for (const change of [
    (item) => {
      item.provenance.config.model = "Another model";
    },
    (item) => {
      item.provenance.config.task_name = "classification";
    },
    (item) => {
      item.provenance.config.pred_len = 720;
    },
    (item) => {
      item.provenance.dataset_files[0].sha256 = "";
    },
  ]) {
    const item = structuredClone(row);
    change(item);
    assert.equal(hasRunProvenance(item), false);
  }
});

test("exports include run identity and preserve metric units", () => {
  const runs = groupBenchmarkRuns([record({ metric: "Accuracy", value: 0.9 })]);
  const csv = resultsCSV(runs, [
    { name: "Accuracy", higher_is_better: true, is_primary: true },
  ]);
  assert.match(csv, /"lookback","horizon","mask_rate","protocol","run_id"/);
  assert.match(csv, /"0\.9"/);
  assert.match(csv, new RegExp(hash("a")));
  assert.equal(formatMetric(0.9, "Accuracy"), "90.00%");
  assert.equal(formatMetric(undefined, "MSE"), "—");
});

test("an admin-created task and its metric direction appear without a built-in mapping", () => {
  const tasks = benchmarkTasks([
    {
      name: "new_task",
      description: "New task",
      primary_metric: "Custom",
      metrics: [{ name: "Custom", higher_is_better: true, is_primary: true }],
    },
  ]);
  const added = tasks.find((task) => task.name === "new_task");
  assert.equal(added.description, "New task");
  assert.equal(added.metrics[0].higher_is_better, true);
  assert.equal(added.models, null);
});

test("task route aliases preserve registered API names and exact spelling wins", () => {
  const configs = [{ name: "Custom_Task" }, { name: "custom_task" }];
  assert.equal(resolveTaskName(configs, "Custom_Task"), "Custom_Task");
  assert.equal(resolveTaskName(configs, "custom_task"), "custom_task");
  assert.equal(
    resolveTaskName([{ name: "Custom_Task" }], "custom-task"),
    "Custom_Task",
  );
  assert.equal(
    resolveTaskName([], "long-term-forecasting"),
    "long_term_forecasting",
  );
  assert.equal(resolveTaskName([], "Unconfigured Task"), "Unconfigured Task");
});

let aggregateRun = 100;
function aggregateRecord(options = {}) {
  return record({
    run_id: (++aggregateRun).toString(16).padStart(64, "0"),
    ...options,
  });
}
const overall = (records, metric = mse) =>
  overallTaskLeaderboard(groupBenchmarkRuns(records), metric, "tsl-scripts-v2");

test("overall task scores average the same datasets and horizons for every ranked model", () => {
  const rows = [];
  for (const [datasetIndex, dataset] of ["ETTh1", "ETTh2"].entries()) {
    for (const [horizonIndex, horizon] of [96, 192].entries()) {
      for (const [modelIndex, model] of ["Model A", "Model B"].entries()) {
        rows.push(
          aggregateRecord({
            model,
            dataset,
            horizon,
            value:
              0.2 + datasetIndex * 0.4 + horizonIndex * 0.2 + modelIndex * 0.1,
          }),
        );
      }
    }
  }
  const summary = overall(rows);
  assert.equal(summary.datasets, 2);
  assert.equal(summary.comparisons, 4);
  assert.deepEqual(
    summary.rows.map((row) => [row.model, row.rank, row.coverage]),
    [
      ["Model A", 1, 4],
      ["Model B", 2, 4],
    ],
  );
  assert.ok(Math.abs(summary.rows[0].score - 0.5) < 1e-12);
  assert.ok(Math.abs(summary.rows[1].score - 0.6) < 1e-12);
});

test("a partial model cannot win an overall ranking by reporting only an easy dataset", () => {
  const summary = overall([
    aggregateRecord({ model: "Complete", dataset: "ETTh1", value: 0.4 }),
    aggregateRecord({ model: "Complete", dataset: "ETTh2", value: 0.6 }),
    aggregateRecord({ model: "Partial", dataset: "ETTh1", value: 0.001 }),
  ]);
  assert.equal(summary.rows[0].model, "Complete");
  assert.equal(summary.rows[1].rank, null);
  assert.equal(summary.rows[1].score, null);
  assert.equal(summary.rows[1].coverage, 1);
  assert.equal(summary.rows[1].total, 2);
});

test("legacy, conflicting and different-protocol records never populate overall scores", () => {
  const foreign = aggregateRecord({ model: "Other protocol" });
  foreign.provenance.protocol.name = "different-protocol";
  const conflict = aggregateRecord({ model: "Conflicting" });
  const invalid = [
    aggregateRecord({ run_id: null, provenance: null, model: "Historical" }),
    foreign,
    conflict,
    { ...conflict, id: ++nextId, value: 0.9 },
  ];
  assert.deepEqual(overall(invalid), { rows: [], datasets: 0, comparisons: 0 });
  assert.deepEqual(
    overall([...invalid, aggregateRecord({ model: "Eligible" })]).rows.map(
      (row) => row.model,
    ),
    ["Eligible"],
  );
});

test("overall rankings use the latest rerun, never the best score or duplicate weight", () => {
  const summary = overall([
    aggregateRecord({
      model: "Rerun",
      value: 0.1,
      created_at: "2026-01-01T00:00:00Z",
    }),
    aggregateRecord({
      model: "Rerun",
      value: 0.9,
      created_at: "2026-02-01T00:00:00Z",
    }),
    aggregateRecord({ model: "Steady", value: 0.5 }),
  ]);
  assert.deepEqual(
    summary.rows.map((row) => [row.model, row.score, row.coverage]),
    [
      ["Steady", 0.5, 1],
      ["Rerun", 0.9, 1],
    ],
  );
});

test("overall rankings do not combine environments, seeds or protocol commits", () => {
  for (const change of [
    (row) => {
      row.provenance.environment.gpu = "Other GPU";
    },
    (row) => {
      row.provenance.protocol.training_seed = 42;
    },
    (row) => {
      row.provenance.protocol.tsl_commit = "Other commit";
    },
  ]) {
    const other = aggregateRecord({ model: "Incompatible", value: 0.00001 });
    change(other);
    const summary = overall([
      aggregateRecord({ model: "A" }),
      aggregateRecord({ model: "B" }),
      other,
    ]);
    assert.deepEqual(
      summary.rows.map((row) => [row.model, row.rank]),
      [
        ["A", 1],
        ["B", 1],
        ["Incompatible", null],
      ],
    );
    assert.equal(summary.rows[2].score, null);
    assert.equal(summary.rows[2].coverage, 0);
  }
});

test("overall rankings honor direction and competition ties", () => {
  const summary = overall(
    [
      aggregateRecord({ model: "A", value: 0.9 }),
      aggregateRecord({ model: "B", value: 0.9 }),
      aggregateRecord({ model: "C", value: 0.8 }),
    ],
    { ...mse, higher_is_better: true },
  );
  assert.deepEqual(
    summary.rows.map((row) => [row.model, row.rank]),
    [
      ["A", 1],
      ["B", 1],
      ["C", 3],
    ],
  );
});

test("different experiment dimensions and dataset fingerprints stay separate benchmark conditions", () => {
  for (const change of [
    (row) => {
      row.prediction_horizon = 192;
      row.provenance.config.pred_len = 192;
    },
    (row) => {
      row.lookback_window = 192;
      row.provenance.config.seq_len = 192;
    },
    (row) => {
      row.mask_rate = 0.5;
      row.provenance.config.mask_rate = 0.5;
    },
    (row) => {
      row.provenance.config.features = "MS";
    },
    (row) => {
      row.provenance.dataset_files[0].sha256 = hash("e");
    },
  ]) {
    const other = aggregateRecord({ model: "B" });
    change(other);
    const summary = overall([aggregateRecord({ model: "A" }), other]);
    assert.equal(summary.comparisons, 2);
    assert.ok(
      summary.rows.every((row) => row.score === null && row.rank === null),
    );
  }
});
