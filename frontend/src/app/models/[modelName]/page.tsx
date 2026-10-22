"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useSearchParams } from "next/navigation";
import { api, type ModelRead } from "@/services/api";
import PageLoading from "@/components/PageLoading";
import BenchmarkExperiments from "@/components/BenchmarkExperiments";
import { LeaderboardError } from "@/components/TaskLeaderboard";
import { useLeaderboard } from "@/lib/use-leaderboard";
import { useSiteSearch } from "@/components/SiteSearch";
import { contentLink } from "@/lib/guide-content";

function ModelPage() {
  const { modelName } = useParams<{ modelName: string }>();
  const pathname = usePathname();
  const params = useSearchParams();
  const { query } = useSiteSearch();
  const { tasks, configs, runs, results, loading, error, retry } =
    useLeaderboard();
  const [profile, setProfile] = useState<{
    name: string;
    model?: ModelRead;
    error?: boolean;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    api
      .getModels()
      .then((models) => {
        if (active)
          setProfile({
            name: modelName,
            model: models.find((model) => model.name === modelName),
          });
      })
      .catch(() => {
        if (active) setProfile({ name: modelName, error: true });
      });
    return () => {
      active = false;
    };
  }, [modelName, attempt]);
  const refresh = () => {
    setAttempt((value) => value + 1);
    retry();
  };
  if (loading || profile?.name !== modelName)
    return <PageLoading label="Loading model results" />;
  if (error || profile.error)
    return (
      <div className="benchmark-page">
        <LeaderboardError retry={refresh} />
      </div>
    );
  const model = profile.model;
  if (!model)
    return (
      <div className="benchmark-page py-16 text-center">
        <h1 className="text-2xl font-semibold">Model not found</h1>
        <Link href="/leaderboard" className="content-button mt-5">
          Browse leaderboards
        </Link>
      </div>
    );

  const modelRuns = runs.filter((run) => run.model === modelName);
  const availableTasks = tasks.filter((task) =>
    modelRuns.some((run) => run.task === task.name),
  );
  const selectedTask =
    availableTasks.find((task) => task.name === params.get("task")) ??
    availableTasks[0];
  const taskRuns = modelRuns.filter((run) => run.task === selectedTask?.name);
  const datasets = [...new Set(taskRuns.map((run) => run.dataset))].sort();
  const dataset = datasets.includes(params.get("dataset") ?? "")
    ? params.get("dataset")!
    : "";
  const config = configs.find((item) => item.name === selectedTask?.name);
  const metrics = [
    ...new Map(
      [
        ...(config?.metrics ?? []),
        ...results
          .filter((row) => row.task.name === selectedTask?.name)
          .map((row) => ({
            ...row.metric,
            is_primary: row.metric.name === config?.primary_metric,
          })),
      ].map((metric) => [metric.name, metric]),
    ).values(),
  ];
  const change = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    for (const field of [
      "lookback",
      "horizon",
      "mask",
      "setup",
      "page",
      "metric",
    ])
      next.delete(field);
    if (key === "task") next.delete("dataset");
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
          className="text-sm text-slate-500 hover:text-amber-700"
        >
          ← Leaderboards
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
              {model.name}
            </h1>
            {model.description && (
              <p className="mt-3 text-sm leading-7 text-slate-500">
                {model.description}
              </p>
            )}
            {model.paper_title && (
              <p className="mt-3 text-sm text-slate-600">
                {model.paper_title}
                {model.publication_year ? ` · ${model.publication_year}` : ""}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {model.paper_url && contentLink(model.paper_url) && (
              <a
                href={contentLink(model.paper_url)!}
                target="_blank"
                rel="noopener noreferrer"
                className="content-button"
              >
                Research paper ↗
              </a>
            )}
            {model.github_url && contentLink(model.github_url) && (
              <a
                href={contentLink(model.github_url)!}
                target="_blank"
                rel="noopener noreferrer"
                className="content-button"
              >
                Code ↗
              </a>
            )}
            <button onClick={refresh} className="content-button">
              Refresh results
            </button>
          </div>
        </div>
      </header>
      {availableTasks.length ? (
        <>
          <div className="flex flex-wrap items-end gap-5 border-t border-slate-200 pt-6">
            <label className="benchmark-field min-w-48 flex-1">
              <span>Task</span>
              <select
                className="benchmark-select"
                aria-label="Task"
                value={selectedTask.name}
                onChange={(event) => change("task", event.target.value)}
              >
                {availableTasks.map((task) => (
                  <option key={task.name} value={task.name}>
                    {task.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="benchmark-field min-w-48 flex-1">
              <span>Dataset</span>
              <select
                className="benchmark-select"
                aria-label="Dataset"
                value={dataset}
                onChange={(event) => change("dataset", event.target.value)}
              >
                <option value="">All datasets</option>
                {datasets.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <Link
              href={`/leaderboard/${encodeURIComponent(selectedTask.name)}${dataset ? `?${new URLSearchParams({ dataset })}` : ""}`}
              className="content-button"
            >
              Compare models
            </Link>
          </div>
          <p className="text-sm leading-6 text-slate-500">
            Published metrics retain their experiment settings and run identity.
            Open the task leaderboard to compare this model with others under
            matching conditions.
          </p>
          <BenchmarkExperiments
            runs={taskRuns.filter((run) => !dataset || run.dataset === dataset)}
            metrics={metrics}
            primaryMetric={config?.primary_metric}
            query={query}
            rankModels={false}
          />
        </>
      ) : (
        <p
          role="status"
          className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-500"
        >
          No benchmark results have been published for this model.
        </p>
      )}
    </div>
  );
}

export default function ModelDetails() {
  return (
    <Suspense fallback={<PageLoading label="Loading model results" />}>
      <ModelPage />
    </Suspense>
  );
}
