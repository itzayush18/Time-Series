"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { TaskIcon } from "@/components/BenchmarkUI";
import PageLoading from "@/components/PageLoading";
import BenchmarkExperiments from "@/components/BenchmarkExperiments";
import TaskLeaderboardTable, {
  LeaderboardEmpty,
  LeaderboardError,
} from "@/components/TaskLeaderboard";
import { useSiteSearch } from "@/components/SiteSearch";
import { canonicalTaskName, taskSlug, taskTheme } from "@/lib/tasks";
import { resolveTaskName } from "@/lib/benchmark-catalog";
import { taskLeaderboard, useLeaderboard } from "@/lib/use-leaderboard";

function TaskPage() {
  const { task: requested } = useParams<{ task: string }>();
  const pathname = usePathname();
  const params = useSearchParams();
  const { query } = useSiteSearch();
  const { configs, tasks, runs, results, loading, error, retry } =
    useLeaderboard();
  const resolved = resolveTaskName(configs, requested);
  const name = canonicalTaskName(resolved);
  const task =
    tasks.find((item) => item.name === resolved) ??
    tasks.find((item) => canonicalTaskName(item.name) === name);
  if (loading) return <PageLoading label="Loading leaderboard" />;
  if (error)
    return (
      <div className="benchmark-page">
        <LeaderboardError retry={retry} />
      </div>
    );
  if (!task)
    return (
      <div className="benchmark-page py-16 text-center">
        <h1 className="text-2xl font-semibold">Task not found</h1>
        <Link href="/leaderboard" className="benchmark-button-primary mt-6">
          Browse leaderboards
        </Link>
      </div>
    );

  const config = configs.find((item) => item.name === task.name);
  const datasets = [
    ...new Set([
      ...task.datasets,
      ...runs.filter((run) => run.task === task.name).map((run) => run.dataset),
    ]),
  ];
  const requestedDataset = params.get("dataset");
  const dataset =
    requestedDataset && datasets.includes(requestedDataset)
      ? requestedDataset
      : "";
  const summary = taskLeaderboard(task, config, runs, dataset);
  const selectedRuns = runs.filter(
    (run) => run.task === task.name && (!dataset || run.dataset === dataset),
  );
  const metrics = [
    ...new Map(
      [
        ...(config?.metrics ?? []),
        ...results
          .filter((row) => row.task.name === task.name)
          .map((row) => ({
            ...row.metric,
            is_primary: row.metric.name === config?.primary_metric,
          })),
      ].map((metric) => [metric.name, metric]),
    ).values(),
  ];
  const changeDataset = (value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set("dataset", value);
    else next.delete("dataset");
    for (const key of ["lookback", "horizon", "mask", "setup", "page"])
      next.delete(key);
    window.history.replaceState(
      null,
      "",
      `${pathname}${next.size ? `?${next}` : ""}`,
    );
  };

  return (
    <div className="benchmark-page space-y-7 pb-6">
      <header className="space-y-5">
        <Link
          href="/leaderboard"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-amber-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Leaderboards
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex items-start gap-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white"
              style={{ color: taskTheme(name).hex }}
            >
              <TaskIcon name={name} className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                {task.title}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-500">
                {task.description}
              </p>
            </div>
          </div>
          <Link
            href={`/guide/${taskSlug(name)}`}
            className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-amber-700"
          >
            Task guide
            <ArrowUpRight className="h-4 w-4" />
          </Link>
          <button onClick={retry} className="content-button">
            Refresh results
          </button>
        </div>
      </header>
      <div className="flex flex-wrap items-end justify-between gap-5 border-t border-slate-200 pt-6">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            {dataset ? `${dataset} leaderboard` : "Overall task leaderboard"}
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {dataset
              ? "Model performance on this dataset."
              : "Compare model performance across datasets in this task."}
          </p>
        </div>
        <label className="benchmark-field w-full sm:w-72">
          <span>View</span>
          <select
            className="benchmark-select"
            aria-label="Leaderboard scope"
            value={dataset}
            onChange={(event) => changeDataset(event.target.value)}
          >
            <option value="">Overall · all datasets</option>
            {datasets.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>
      {summary.rows.length > 0 && summary.metric ? (
        <TaskLeaderboardTable
          summary={summary}
          metric={summary.metric}
          query={query}
        />
      ) : selectedRuns.length === 0 ? (
        <LeaderboardEmpty />
      ) : (
        <p
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900"
        >
          {selectedRuns.every((run) => run.legacy)
            ? "Historical results are available below. Rankings require benchmark results with complete run provenance."
            : "Results are available below. An aggregate ranking needs a configured primary metric and comparable runs."}
        </p>
      )}
      {selectedRuns.length > 0 && (
        <BenchmarkExperiments
          runs={selectedRuns}
          metrics={metrics}
          primaryMetric={config?.primary_metric}
          query={query}
        />
      )}
    </div>
  );
}

export default function LeaderboardTaskPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading leaderboard" />}>
      <TaskPage />
    </Suspense>
  );
}
