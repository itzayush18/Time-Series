"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { MetricConfig } from "@/services/api";
import {
  formatMetric,
  latestBenchmarkRuns,
  resultsCSV,
  setupLabel,
  sortBenchmarkRuns,
  type BenchmarkRun,
} from "@/lib/benchmark-results";
import { matchesSearch } from "@/lib/site-search";

const PAGE_SIZE = 25;

export default function BenchmarkExperiments({
  runs,
  metrics,
  primaryMetric,
  query,
  rankModels = true,
}: {
  runs: BenchmarkRun[];
  metrics: MetricConfig[];
  primaryMetric?: string | null;
  query: string;
  rankModels?: boolean;
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    window.history.replaceState(
      null,
      "",
      `${pathname}${next.size ? `?${next}` : ""}`,
    );
  };
  const latest =
    params.get("history") === "1" ? runs : latestBenchmarkRuns(runs);
  const choices = (field: "lookback" | "horizon" | "maskRate") =>
    [
      ...new Set(
        latest.map((run) => run[field]).filter((value) => value !== null),
      ),
    ].sort((a, b) => a - b);
  const setups = [
    ...new Map(latest.map((run) => [run.setupKey, run])).values(),
  ];
  const filters = [
    ["lookback", "Lookback", "lookback"],
    ["horizon", "Forecast horizon", "horizon"],
    ["mask", "Mask rate", "maskRate"],
  ] as const;
  const metric =
    metrics.find((item) => item.name === params.get("metric")) ??
    metrics.find((item) => item.name === primaryMetric) ??
    metrics[0];
  const selected = latest.filter(
    (run) =>
      filters.every(
        ([key, , field]) =>
          !params.get(key) || String(run[field]) === params.get(key),
      ) &&
      (!params.get("setup") || run.setupKey === params.get("setup")) &&
      matchesSearch(
        query,
        run.model,
        run.dataset,
        ...Object.keys(run.metrics),
        run.runId ?? "",
      ),
  );
  const ranked =
    metric && rankModels
      ? sortBenchmarkRuns(latestBenchmarkRuns(selected), metric)
      : [];
  const ranks = new Map(ranked.map((run) => [run.key, run.rank]));
  const sorted = selected
    .map((run) => ({ ...run, rank: ranks.get(run.key) ?? null }))
    .sort(
      (a, b) =>
        (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
        a.model.localeCompare(b.model) ||
        b.createdAt.localeCompare(a.createdAt),
    );
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const requestedPage = Number(params.get("page"));
  const page =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? Math.min(requestedPage, pages)
      : 1;
  const visible = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const exportCSV = () => {
    const url = URL.createObjectURL(
      new Blob([resultsCSV(sorted, metrics)], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "benchmark-results.csv";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const reset = () => {
    const next = new URLSearchParams(params.toString());
    for (const key of [
      "lookback",
      "horizon",
      "mask",
      "setup",
      "metric",
      "history",
      "page",
    ])
      next.delete(key);
    window.history.replaceState(
      null,
      "",
      `${pathname}${next.size ? `?${next}` : ""}`,
    );
  };

  return (
    <section
      aria-label="Individual experiment results"
      className="space-y-5 border-t border-slate-200 pt-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Individual experiments
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Every published result is available here. Select the same dataset,
            lookback, horizon, mask rate and evaluation setup to compare model
            ranks.
          </p>
        </div>
        <button
          onClick={exportCSV}
          disabled={!sorted.length}
          className="content-button disabled:opacity-50"
        >
          Download CSV
        </button>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        {filters.map(
          ([key, label, field]) =>
            choices(field).length > 0 && (
              <label key={key} className="benchmark-field min-w-36 flex-1">
                <span>{label}</span>
                <select
                  className="benchmark-select"
                aria-label={label}
                  value={params.get(key) ?? ""}
                  onChange={(event) => update(key, event.target.value)}
                >
                  <option value="">All</option>
                  {choices(field).map((value) => (
                    <option key={value} value={value}>
                      {field === "maskRate" ? `${value * 100}%` : value}
                    </option>
                  ))}
                  {params.get(key) &&
                    !choices(field).some(
                      (value) => String(value) === params.get(key),
                    ) && (
                      <option value={params.get(key)!}>
                        Unavailable · {params.get(key)}
                      </option>
                    )}
                </select>
              </label>
            ),
        )}
        <label className="benchmark-field min-w-48 flex-[2]">
          <span>Evaluation setup</span>
          <select
            className="benchmark-select"
            aria-label="Evaluation setup"
            value={params.get("setup") ?? ""}
            onChange={(event) => update("setup", event.target.value)}
          >
            <option value="">All setups</option>
            {setups.map((run) => (
              <option key={run.setupKey} value={run.setupKey}>
              {run.dataset} · {setupLabel(run)}
                {run.legacy ? "" : ` · ${run.setupKey.slice(0, 6)}`}
              </option>
            ))}
            {params.get("setup") &&
              !setups.some((run) => run.setupKey === params.get("setup")) && (
                <option value={params.get("setup")!}>Unavailable setup</option>
              )}
          </select>
        </label>
        {metrics.length > 0 && (
          <label className="benchmark-field min-w-36 flex-1">
            <span>Ranking metric</span>
            <select
              className="benchmark-select"
              aria-label="Ranking metric"
              value={metric?.name ?? ""}
              onChange={(event) => update("metric", event.target.value)}
            >
              {metrics.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name} {item.higher_is_better ? "↑" : "↓"}
                </option>
              ))}
            </select>
          </label>
        )}
        <button onClick={reset} className="content-button">
          Reset filters
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <p role="status">
          {sorted.length} {sorted.length === 1 ? "experiment" : "experiments"} ·{" "}
          {sorted.filter((run) => run.legacy).length} historical records
        </p>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={params.get("history") === "1"}
            onChange={(event) =>
              update("history", event.target.checked ? "1" : "")
            }
          />
          Include previous reruns
        </label>
      </div>
      {!visible.length ? (
        <p
          role="status"
          className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500"
        >
          No experiments match these filters.
        </p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div
            role="region"
            aria-label="Scrollable experiment results"
            tabIndex={0}
            className="overflow-x-auto"
          >
            <table className="benchmark-table w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <tr>
                  {[
                    "Rank",
                    "Model",
                    "Dataset",
                    "Lookback",
                    "Horizon",
                    "Mask rate",
                    ...metrics.map((item) => item.name),
                    "Run",
                  ].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="whitespace-nowrap px-3.5 py-3 sm:px-4 font-medium"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((run) => (
                  <tr key={run.key}>
                    <td className="px-3.5 py-2.5 sm:px-4 sm:py-3 font-mono text-slate-500">
                      {run.rank ?? "—"}
                    </td>
                    <th scope="row" className="px-3.5 py-2.5 sm:px-4 sm:py-3 font-semibold">
                      <Link
                        href={`/models/${encodeURIComponent(run.model)}`}
                        className="text-slate-900 hover:text-amber-700 hover:underline"
                      >
                        {run.model}
                      </Link>
                    </th>
                    <td className="px-3.5 py-2.5 sm:px-4 sm:py-3 text-slate-600">{run.dataset}</td>
                    <td className="px-3.5 py-2.5 sm:px-4 sm:py-3 font-mono text-slate-600">
                      {run.lookback ?? "—"}
                    </td>
                    <td className="px-3.5 py-2.5 sm:px-4 sm:py-3 font-mono text-slate-600">
                      {run.horizon ?? "—"}
                    </td>
                    <td className="px-3.5 py-2.5 sm:px-4 sm:py-3 font-mono text-slate-600">
                      {run.maskRate === null ? "—" : `${run.maskRate * 100}%`}
                    </td>
                    {metrics.map((item) => (
                      <td
                        key={item.name}
                        className="px-3.5 py-2.5 sm:px-4 sm:py-3 font-mono text-slate-800"
                      >
                        {formatMetric(run.metrics[item.name], item.name)}
                      </td>
                    ))}
                    <td className="min-w-64 px-3.5 py-2.5 sm:px-4 sm:py-3 text-xs text-slate-500">
                      <details>
                        <summary className="cursor-pointer text-amber-800">
                          {run.legacy
                            ? "Historical · unranked"
                            : run.conflicts
                              ? "Conflicting · unranked"
                              : "Run details"}
                        </summary>
                        <div className="mt-3 space-y-2 break-all leading-5">
                          <p>
                            {run.legacy
                              ? "This record has no complete run provenance and is excluded from rankings."
                              : setupLabel(run)}
                          </p>
                          {run.runId && <p>Run ID: {run.runId}</p>}
                          {run.provenance?.dataset_files?.map((file) => (
                            <p key={file.path}>
                              {file.path} · SHA-256 {file.sha256}
                            </p>
                          ))}
                          <p>
                            Published:{" "}
                            {new Date(run.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
            <p>
              Page {page} of {pages}
            </p>
            <div className="flex gap-3">
              <button
                className="content-button disabled:opacity-40"
                disabled={page <= 1}
                onClick={() => update("page", String(page - 1))}
              >
                Previous
              </button>
              <button
                className="content-button disabled:opacity-40"
                disabled={page >= pages}
                onClick={() => update("page", String(page + 1))}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
      <p className="text-xs leading-6 text-slate-500">
        {rankModels
          ? `Ranks use ${metric?.name ?? "the selected metric"} only within one matching comparison setup.`
          : "Open the task leaderboard to compare ranks across models."}{" "}
        Historical records, previous reruns and conflicting runs stay unranked.
        The latest rerun is shown by default. Anomaly scores use point-adjusted
        F1; accuracy is displayed as a percentage.
      </p>
    </section>
  );
}
