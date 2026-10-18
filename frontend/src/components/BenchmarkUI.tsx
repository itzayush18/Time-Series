"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  CircleDot,
  Database,
  Grid2X2,
  MoveRight,
  ScanLine,
  Timer,
  Waypoints,
} from "lucide-react";
import {
  api,
  contentApi,
  type TaskConfig,
  type TaskSummary,
} from "@/services/api";
import {
  benchmarkTasks,
  PROTOCOL_SCOPE,
  type BenchmarkTask,
} from "@/lib/benchmark-catalog";
import { taskTheme } from "@/lib/tasks";

export function useBenchmarkCatalog() {
  const [state, setState] = useState<{
    configs: TaskConfig[];
    summaries: TaskSummary[];
    settings: Record<string, string>;
    loading: boolean;
    unavailable: boolean;
  }>({
    configs: [],
    summaries: [],
    settings: {},
    loading: true,
    unavailable: false,
  });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [configs, summaries, settings] = await Promise.allSettled([
        api.getTaskConfigs(),
        api.getTasksSummary(),
        contentApi.getSettings(),
      ]);
      if (!cancelled)
        setState({
          configs: configs.status === "fulfilled" ? configs.value : [],
          summaries: summaries.status === "fulfilled" ? summaries.value : [],
          settings:
            settings.status === "fulfilled"
              ? Object.fromEntries(settings.value.map((s) => [s.key, s.value]))
              : {},
          loading: false,
          unavailable:
            configs.status === "rejected" || summaries.status === "rejected",
        });
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [revision]);
  return {
    ...state,
    tasks: benchmarkTasks(state.configs, state.summaries),
    retry: () => setRevision((r) => r + 1),
  };
}

export function TaskIcon({
  name,
  className = "h-5 w-5",
}: {
  name: string;
  className?: string;
}) {
  const Icon =
    name === "long_term_forecasting"
      ? ChartNoAxesCombined
      : name === "short_term_forecasting"
        ? Timer
        : name === "imputation"
          ? Grid2X2
          : name === "anomaly_detection"
            ? ScanLine
            : name === "classification"
              ? Waypoints
              : CircleDot;
  return <Icon className={className} aria-hidden="true" />;
}

export function ScopeStrip() {
  return (
    <div className="benchmark-scope grid grid-cols-2 divide-x divide-slate-200/70 overflow-hidden rounded-2xl border border-slate-200/80 bg-white lg:grid-cols-4">
      {[
        [5, "benchmark tasks"],
        [PROTOCOL_SCOPE.models, "models in the protocol"],
        [PROTOCOL_SCOPE.datasets, "dataset groups"],
        [PROTOCOL_SCOPE.experiments.toLocaleString(), "planned experiments"],
      ].map(([value, label]) => (
        <div key={label} className="px-5 py-5 sm:px-7">
          <div className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            {value}
          </div>
          <div className="mt-1 text-xs text-slate-500">{label}</div>
        </div>
      ))}
    </div>
  );
}

export function CatalogNotice({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <p>
        The result service is unavailable. You can still explore the planned
        benchmark coverage.
      </p>
      <button
        onClick={onRetry}
        className="font-semibold underline underline-offset-4"
      >
        Try again
      </button>
    </div>
  );
}

export function BenchmarkTaskCard({
  task,
  number,
  expanded = false,
}: {
  task: BenchmarkTask;
  number: number;
  expanded?: boolean;
}) {
  const color = taskTheme(task.name).hex;
  return (
    <article className="benchmark-task-card group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between">
        <div
          className="flex h-11 w-11 items-center justify-center rounded-xl"
          style={{ background: `${color}0d`, color }}
        >
          <TaskIcon name={task.name} />
        </div>
        <span className="font-mono text-xs text-slate-400">
          {String(number).padStart(2, "0")}
        </span>
      </div>
      <Link
        href={`/leaderboard/${encodeURIComponent(task.name)}`}
        className="mb-2 flex items-center justify-between gap-3 text-lg font-semibold tracking-tight text-slate-900 hover:text-amber-700"
      >
        {task.title}
        <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </Link>
      <p className="min-h-10 text-sm leading-relaxed text-slate-500">
        {task.description}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {task.metrics.map((metric) => (
          <span
            key={metric.name}
            title={
              metric.higher_is_better ? "Higher is better" : "Lower is better"
            }
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600"
          >
            {metric.name}
            {metric.higher_is_better ? (
              <ArrowUp className="h-3 w-3" />
            ) : (
              <ArrowDown className="h-3 w-3" />
            )}
          </span>
        ))}
      </div>
      <div className="mt-5 flex-1 border-t border-dashed border-slate-200 pt-4">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <Database className="h-3 w-3" />
          {task.datasets.length
            ? `${task.datasets.length} dataset groups`
            : "Explore available datasets"}
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1.5">
          {(expanded ? task.datasets : task.datasets.slice(0, 4)).map(
            (dataset) => (
              <Link
                key={dataset}
                href={{
                  pathname: `/leaderboard/${encodeURIComponent(task.name)}`,
                  query: { dataset },
                }}
                className="break-words text-xs text-slate-600 hover:text-amber-700 hover:underline"
              >
                {dataset}
              </Link>
            ),
          )}
          {!expanded && task.datasets.length > 4 && (
            <Link
              href={`/leaderboard/${encodeURIComponent(task.name)}`}
              className="text-xs text-slate-400 hover:text-slate-700"
            >
              +{task.datasets.length - 4} more
            </Link>
          )}
        </div>
      </div>
      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          {task.models !== null ? (
            <>
              <span className="font-semibold text-slate-700">
                {task.models}
              </span>{" "}
              models ·{" "}
              <span className="font-semibold text-slate-700">
                {task.experiments}
              </span>{" "}
              runs planned
            </>
          ) : (
            "Configured benchmark task"
          )}
        </p>
        <Link
          href={`/leaderboard/${encodeURIComponent(task.name)}`}
          aria-label={`Explore ${task.title}`}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-50 text-slate-500 transition-colors hover:bg-amber-100 hover:text-amber-800"
        >
          <MoveRight className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}

export function ComparisonSteps() {
  return (
    <section
      id="how-to-compare"
      className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"
    >
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="benchmark-eyebrow">A useful comparison</p>
          <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-900">
            Same question. Same conditions.
          </h2>
        </div>
        <Link
          href="/guide"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-amber-700"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Read the guide
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>
      <div className="grid gap-6 sm:grid-cols-3">
        {[
          [
            "01",
            "Choose a task & dataset",
            "Start with the prediction problem and the data it is evaluated on.",
          ],
          [
            "02",
            "Match the experiment",
            "Use the same protocol, data version, environment and task settings.",
          ],
          [
            "03",
            "Read the right metric",
            "Compare a specific horizon or mask rate, then inspect the run details.",
          ],
        ].map(([number, title, text]) => (
          <div key={number} className="flex gap-3">
            <span className="pt-0.5 font-mono text-xs text-amber-600">
              {number}
            </span>
            <div>
              <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                {text}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
