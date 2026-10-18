"use client";

import Link from "next/link";
import { ArrowUpRight, ChartNoAxesCombined } from "lucide-react";
import {
  CatalogNotice,
  TaskIcon,
  useBenchmarkCatalog,
} from "@/components/BenchmarkUI";
import { useSiteSearch } from "@/components/SiteSearch";
import PageLoading from "@/components/PageLoading";
import { matchesSearch } from "@/lib/site-search";
import { taskTheme } from "@/lib/tasks";

export default function LeaderboardPage() {
  const { tasks, loading, unavailable, retry } = useBenchmarkCatalog();
  const { query, setQuery } = useSiteSearch();
  const filtered = tasks.filter((task) =>
    matchesSearch(
      query,
      task.title,
      task.description,
      ...task.datasets,
      ...task.metrics.map((metric) => metric.name),
    ),
  );
  if (loading) return <PageLoading label="Loading leaderboards" />;
  return (
    <div className="benchmark-page space-y-7 pb-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Leaderboards
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-500">
          Find the strongest models for your task, without checking every
          dataset.
        </p>
      </header>
      <Link
        href="/leaderboard/overall"
        className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 hover:border-amber-400"
      >
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <ChartNoAxesCombined
            aria-hidden="true"
            className="h-7 w-7 shrink-0 text-amber-700"
          />
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Overall model comparison
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Every task in one view, with a separate ranking for each.
            </p>
          </div>
        </div>
        <ArrowUpRight
          aria-hidden="true"
          className="h-5 w-5 shrink-0 text-slate-500"
        />
      </Link>
      {unavailable && <CatalogNotice onRetry={retry} />}
      <section
        aria-label="Task leaderboards"
        className="grid gap-4 lg:grid-cols-2"
      >
        {filtered.map((task) => (
          <Link
            key={task.name}
            href={`/leaderboard/${encodeURIComponent(task.name)}`}
            className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 hover:border-slate-400"
          >
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-50"
              style={{ color: taskTheme(task.name).hex }}
            >
              <TaskIcon name={task.name} />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold text-slate-900">
                {task.title}
              </h2>
              <p className="mt-2 text-sm leading-7 text-slate-500">
                {task.description}
              </p>
              <p className="mt-4 text-sm font-medium text-amber-700">
                View overall ranking
              </p>
            </div>
            <ArrowUpRight
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-slate-400"
            />
          </Link>
        ))}
      </section>
      {!filtered.length && (
        <div
          role="status"
          className="rounded-xl border border-dashed border-slate-300 p-10 text-center"
        >
          <p className="text-slate-600">No tasks match your search.</p>
          <button className="content-button mt-4" onClick={() => setQuery("")}>
            Clear search
          </button>
        </div>
      )}
    </div>
  );
}
