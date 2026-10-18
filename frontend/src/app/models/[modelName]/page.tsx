"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, errorMessage, ModelDetail } from "@/services/api";
import { normaliseScore, taskLabel, useTaskConfigs } from "@/lib/tasks";
import {
  MetricComparisonRadarChart,
  ModelComparisonBarChart,
} from "@/components/Charts";
import Table, { Column } from "@/components/Table";
import { useSiteSearch } from "@/components/SiteSearch";
import { matchesSearch } from "@/lib/site-search";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  ExternalLink,
  GitBranch,
  Award,
  BarChart4,
  Layers,
} from "lucide-react";

type Score = ModelDetail["benchmark_scores"][number];
type TaskMeta = Record<
  string,
  { primary: string | null; higherIsBetter: Record<string, boolean> }
>;

/** The task's ranking metric, normalised to 0-100 the same way the overall
 *  leaderboard does it. Returns null when the score is not that metric. */
function primaryIndex(s: Score, taskMeta: TaskMeta): number | null {
  const meta = taskMeta[s.task_name];
  if (!meta || meta.primary !== s.metric_name) return null;
  return normaliseScore(s.value, meta.higherIsBetter[s.metric_name] ?? false);
}

/** Group normalised indices by `key` and average each group. */
function averageIndex(
  scores: Score[],
  taskMeta: TaskMeta,
  key: (s: Score) => string,
) {
  const groups: Record<string, number[]> = {};
  scores.forEach((s) => {
    const index = primaryIndex(s, taskMeta);
    if (index !== null) (groups[key(s)] ||= []).push(index);
  });
  return Object.entries(groups).map(([name, values]) => ({
    name,
    value:
      Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10,
  }));
}

export default function ModelDetails() {
  const { query } = useSiteSearch();
  const params = useParams();
  const modelName = params.modelName as string;

  const [details, setDetails] = useState<ModelDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Primary metric and sort direction per task come from task_metrics via
  // GET /tasks/config, so a task or metric an admin adds charts correctly.
  const { configs } = useTaskConfigs();

  const taskMeta = useMemo<TaskMeta>(() => {
    const map: TaskMeta = {};
    configs.forEach((c) => {
      const higherIsBetter: Record<string, boolean> = {};
      c.metrics.forEach((m) => {
        higherIsBetter[m.name] = m.higher_is_better;
      });
      map[c.name] = { primary: c.primary_metric, higherIsBetter };
    });
    return map;
  }, [configs]);

  useEffect(() => {
    async function loadModelDetails() {
      try {
        setLoading(true);
        setError(null);
        const res = await api.getModelDetails(modelName);
        setDetails(res);
      } catch (err) {
        setError(errorMessage(err, "Failed to load model details."));
      } finally {
        setLoading(false);
      }
    }
    loadModelDetails();
  }, [modelName]);

  const scoreColumns: Column<Score>[] = [
    {
      key: "task_name",
      label: "Task",
      sortable: true,
      render: (item) => (
        <Link
          href={`/leaderboard/${item.task_name}`}
          className="font-bold text-foreground hover:text-primary transition-colors"
        >
          {taskLabel(item.task_name)}
        </Link>
      ),
    },
    {
      key: "dataset_name",
      label: "Dataset",
      sortable: true,
      render: (item) => (
        <Link
          href={`/datasets/${item.dataset_name}`}
          className="font-semibold text-blue-500 hover:underline"
        >
          {item.dataset_name}
        </Link>
      ),
    },
    {
      key: "metric_name",
      label: "Metric",
      sortable: true,
    },
    {
      key: "value",
      label: "Score",
      sortable: true,
      render: (item) => (
        <span className="font-mono font-bold">{item.value.toFixed(4)}</span>
      ),
    },
    {
      key: "rank",
      label: "Rank",
      sortable: true,
      align: "center",
      render: (item) => (
        <span
          className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full font-bold text-xs border ${
            item.rank === 1
              ? "bg-amber-100 text-amber-900 border-amber-200"
              : item.rank === 2
                ? "bg-slate-100 text-slate-900 border-slate-200"
                : item.rank === 3
                  ? "bg-orange-100 text-orange-950 border-orange-200"
                  : "bg-zinc-100 text-zinc-800 border-zinc-200"
          }`}
        >
          #{item.rank}
        </span>
      ),
    },
  ];

  // One radar axis per task this model actually has a ranking-metric result
  // for, averaged over that task's datasets.
  const radarChartData = useMemo(() => {
    if (!details) return [];
    return averageIndex(
      details.benchmark_scores,
      taskMeta,
      (s) => s.task_name,
    ).map(({ name, value }) => ({ task: taskLabel(name), [modelName]: value }));
  }, [details, modelName, taskMeta]);

  // Same index, grouped by dataset instead of by task.
  const barChartData = useMemo(() => {
    if (!details) return [];
    return averageIndex(
      details.benchmark_scores,
      taskMeta,
      (s) => s.dataset_name,
    ).map(({ name, value }) => ({ model: name, score: value }));
  }, [details, taskMeta]);

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse">
        {/* Header Skeleton */}
        <div className="bg-card border border-border rounded-xl p-8 h-48"></div>
        {/* Two Columns Grid Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-card border border-border rounded-xl h-96"></div>
          <div className="bg-card border border-border rounded-xl h-96"></div>
        </div>
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-bold text-foreground">
          Model Profile Not Found
        </h2>
        <p className="text-muted-foreground mt-2 max-w-sm">
          The model &ldquo;{modelName}&rdquo; could not be loaded from backend.
        </p>
        <Link
          href="/leaderboard"
          className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          View Leaderboard
        </Link>
      </div>
    );
  }

  const { model, supported_tasks, benchmark_scores } = details;

  return (
    <div className="space-y-8">
      {/* Navigation */}
      <Link
        href="/leaderboard"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-all btn-interactive"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Leaderboard</span>
      </Link>

      {/* Model Profile Card */}
      <div className="premium-card flex flex-col md:flex-row justify-between gap-6 md:p-8 hover-glow">
        <div className="space-y-4 max-w-3xl">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-black text-foreground">
              {model.name}
            </h1>
            {model.publication_year && (
              <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary text-secondary-foreground text-xs font-semibold border border-border">
                <Calendar className="h-3 w-3" />
                <span>{model.publication_year}</span>
              </span>
            )}
          </div>

          <p className="text-sm text-muted-foreground leading-relaxed">
            {model.description || "No description available for this model."}
          </p>

          {model.paper_title && (
            <div className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground block mb-0.5">
                Publication Paper:
              </span>
              <span className="italic">{model.paper_title}</span>
            </div>
          )}
        </div>

        {/* Action Links */}
        <div className="flex flex-row md:flex-col gap-3 justify-start items-start md:items-end">
          {model.paper_url && (
            <a
              href={model.paper_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg border border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white px-4 py-2 text-xs font-bold transition-all cursor-pointer btn-interactive shadow-sm hover:shadow"
            >
              <span>Paper Link</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {model.github_url && (
            <a
              href={model.github_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 rounded-lg border border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white px-4 py-2 text-xs font-bold transition-all cursor-pointer btn-interactive shadow-sm hover:shadow"
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>GitHub Library</span>
            </a>
          )}
        </div>
      </div>

      {/* Grid: Scores Table & Visual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Side: Score Summary and Tasks */}
        <div className="space-y-8">
          {/* Supported Tasks */}
          <div className="premium-card">
            <h3 className="text-base font-bold text-foreground mb-4 flex items-center gap-2">
              <Layers className="h-4.5 w-4.5 text-primary" />
              <span>Supported Benchmark Tasks</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {supported_tasks.length === 0 ? (
                <span className="text-xs text-muted-foreground">
                  No tasks registered
                </span>
              ) : (
                supported_tasks.map((task) => (
                  <Link
                    key={task}
                    href={`/leaderboard/${task}`}
                    className="px-3.5 py-1.5 rounded-full bg-zinc-100 text-zinc-800 text-xs font-bold border border-zinc-200 hover:bg-[var(--accent)] hover:text-white hover:border-[var(--accent)] transition-all btn-interactive shadow-sm hover:shadow"
                  >
                    {taskLabel(task)}
                  </Link>
                ))
              )}
            </div>
          </div>

          {/* Scores Table */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-foreground flex items-center gap-2">
              <Award className="h-4.5 w-4.5 text-primary" />
              <span>Benchmark Results</span>
            </h3>
            <Table
              key={query}
              columns={scoreColumns}
              data={benchmark_scores.filter((row) =>
                matchesSearch(
                  query,
                  row.task_name,
                  row.dataset_name,
                  row.metric_name,
                ),
              )}
              exportFileName={`ts-benchmark-${modelName}`}
              itemsPerPage={5}
            />
          </div>
        </div>

        {/* Right Side: Charts Cards */}
        <div className="space-y-8">
          {/* Radar Chart comparing tasks — needs 3 axes to read as a shape */}
          {radarChartData.length >= 3 && (
            <div className="premium-card">
              <h3 className="text-base font-bold text-foreground mb-1 flex items-center gap-2">
                <BarChart4 className="h-4.5 w-4.5 text-primary" />
                <span>Capabilities Profile</span>
              </h3>
              <p className="text-xs text-muted-foreground mb-6">
                Each task&rsquo;s ranking metric normalised to a 0-100 index,
                averaged over its datasets. Higher is better.
              </p>
              <MetricComparisonRadarChart
                data={radarChartData}
                models={[modelName]}
              />
            </div>
          )}

          {/* Bar Chart comparing dataset performance */}
          {barChartData.length > 0 && (
            <div className="premium-card">
              <h3 className="text-base font-bold text-foreground mb-1">
                Dataset Performance Index
              </h3>
              <p className="text-xs text-muted-foreground mb-6">
                The same 0-100 index grouped by dataset, showing stability
                across benchmarks.
              </p>
              <ModelComparisonBarChart data={barChartData} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
