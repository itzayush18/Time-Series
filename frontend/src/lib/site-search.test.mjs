import test from "node:test";
import assert from "node:assert/strict";
import { matchesSearch } from "./site-search.ts";
import { paperResearchAreas, RESEARCH_AREAS } from "./paper-tasks.ts";

test("site search matches all words across fields and normalizes case, accents and task separators", () => {
  assert.equal(
    matchesSearch(" FORECASTING long term ", "long_term_forecasting"),
    true,
  );
  assert.equal(
    matchesSearch("mse weather", "Weather", "Metrics: MSE MAE"),
    true,
  );
  assert.equal(matchesSearch("cafe", "Café"), true);
  assert.equal(matchesSearch("long-term", "Long–term forecasting"), true);
  assert.equal(matchesSearch("unknown mse", "Weather", "MSE"), false);
  assert.equal(matchesSearch("   ", "Anything"), true);
});

test("research filters expose exactly the five benchmark tasks", () => {
  assert.deepEqual(
    RESEARCH_AREAS.map((area) => area.name),
    [
      "long_term_forecasting",
      "short_term_forecasting",
      "anomaly_detection",
      "classification",
      "imputation",
    ],
  );
});

test("legacy paper categories map to task areas while specific forecasting titles refine horizons", () => {
  const areas = (title, category) => paperResearchAreas({ title, category });
  assert.deepEqual(areas("A forecasting method", "Time Series Forecasting"), [
    "long_term_forecasting",
    "short_term_forecasting",
  ]);
  assert.deepEqual(
    areas("Long-term time series forecasting", "Time Series Forecasting"),
    ["long_term_forecasting"],
  );
  assert.deepEqual(
    areas("A model for the M4 competition", "Time Series Forecasting"),
    ["short_term_forecasting"],
  );
  assert.deepEqual(areas("TEASER", "Time Series Early Classification"), [
    "classification",
  ]);
  assert.deepEqual(areas("TranAD", "Time Series Anomaly Detection"), [
    "anomaly_detection",
  ]);
  assert.deepEqual(
    areas(
      "Conditioned diffusion for time series imputation",
      "Irregular Time Series Learning",
    ),
    ["imputation"],
  );
});

test("broad papers without task evidence stay available without an invented task label", () => {
  assert.deepEqual(
    paperResearchAreas({
      title: "A time series foundation model",
      category: "Time Series Foundation Model",
    }),
    [],
  );
  assert.deepEqual(
    paperResearchAreas({
      title: "Forecasting and classification",
      category: "Other",
    }),
    ["long_term_forecasting", "short_term_forecasting", "classification"],
  );
});

test("curated task categories take precedence over techniques mentioned in titles", () => {
  assert.deepEqual(
    paperResearchAreas({
      title: "Forecasting-based time series anomaly detection",
      category: "Time Series Anomaly Detection",
    }),
    ["anomaly_detection"],
  );
  assert.deepEqual(
    paperResearchAreas({
      title: "Long-term representations for classification",
      category: "Other",
    }),
    ["classification"],
  );
  assert.deepEqual(
    paperResearchAreas({
      title: "A short-horizon forecasting study",
      category: "long_term_forecasting",
    }),
    ["long_term_forecasting"],
  );
});
