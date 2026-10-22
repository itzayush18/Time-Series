"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PageLoading from "@/components/PageLoading";
import {
  LeaderboardEmpty,
  LeaderboardError,
} from "@/components/TaskLeaderboard";
import { useSiteSearch } from "@/components/SiteSearch";
import { taskLeaderboard, useLeaderboard } from "@/lib/use-leaderboard";
import { formatMetric } from "@/lib/benchmark-results";
import { matchesSearch } from "@/lib/site-search";

export default function OverallLeaderboardPage() {
  const { tasks, configs, runs, loading, error, retry } = useLeaderboard();
  const { query } = useSiteSearch();
  if (loading) return <PageLoading label="Loading overall comparison" />;
  const summaries = tasks.map((task) => ({
    task,
    ...taskLeaderboard(
      task,
      configs.find((config) => config.name === task.name),
      runs,
    ),
  }));
  const hasResults = summaries.some((summary) => summary.rows.length > 0);
  const models = [
    ...new Set(
      summaries.flatMap((summary) => summary.rows.map((row) => row.model)),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const filtered = models.filter((model) =>
    matchesSearch(
      query,
      model,
      ...summaries
        .filter((summary) => summary.rows.some((row) => row.model === model))
        .flatMap((summary) => [summary.task.title, summary.metric?.name ?? ""]),
    ),
  );
  return (
    <div className="benchmark-page space-y-7 pb-6">
      <header>
        <Link
          href="/leaderboard"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-amber-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Leaderboards
        </Link>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Overall model comparison
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-500">
          Compare models across tasks at a glance. Each task has its own metric
          and ranking.
        </p>
        <button onClick={retry} className="content-button mt-4">
          Refresh results
        </button>
      </header>
      <nav aria-label="Task leaderboards" className="flex flex-wrap gap-2">
        {tasks.map((task) => (
          <Link
            key={task.name}
            href={`/leaderboard/${encodeURIComponent(task.name)}`}
            className="content-button"
          >
            {task.title}
          </Link>
        ))}
      </nav>
      {error ? (
        <LeaderboardError retry={retry} />
      ) : !hasResults ? (
        runs.length ? (
          <p
            role="status"
            className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm leading-7 text-amber-900"
          >
            {runs.length} published records are available. Open a task above to
            inspect individual experiments. Aggregate rankings require complete
            provenance, a configured primary metric and matching comparison
            conditions.
          </p>
        ) : (
          <LeaderboardEmpty />
        )
      ) : filtered.length ? (
        <section
          aria-label="Overall task rankings"
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
        >
          <div
            className="overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="Scrollable overall comparison"
          >
            <table className="benchmark-table overall-comparison-table w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 z-20 min-w-36 bg-slate-50 px-4 py-5 font-medium"
                  >
                    Model
                  </th>
                  {summaries.map((summary) => (
                    <th
                      scope="col"
                      key={summary.task.name}
                      className="min-w-36 px-4 py-5 text-right font-medium"
                    >
                      <Link
                        className="hover:text-amber-700"
                        href={`/leaderboard/${encodeURIComponent(summary.task.name)}`}
                      >
                        {summary.task.title}
                      </Link>
                      <span className="mt-1 block font-normal">
                        {summary.metric
                          ? `${summary.metric.name} ${summary.metric.higher_is_better ? "↑" : "↓"}`
                          : "Awaiting results"}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((model) => (
                  <tr key={model}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-white px-4 py-5 font-semibold"
                    >
                      <Link
                        className="text-slate-900 hover:text-amber-700 hover:underline"
                        href={`/models/${encodeURIComponent(model)}`}
                      >
                        {model}
                      </Link>
                    </th>
                    {summaries.map((summary) => {
                      const row = summary.rows.find(
                        (item) => item.model === model,
                      );
                      return (
                        <td
                          key={summary.task.name}
                          className="whitespace-nowrap px-4 py-5 text-right font-mono text-slate-800"
                        >
                          {row?.score != null && summary.metric ? (
                            <>
                              <span className="mr-3 text-xs text-slate-400">
                                #{row.rank}
                              </span>
                              {formatMetric(row.score, summary.metric.name)}
                            </>
                          ) : (
                            <span className="text-sm text-slate-400">
                              {row
                                ? `${row.coverage}/${row.total} conditions`
                                : "No comparable results"}
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-100 px-5 py-4 text-xs leading-6 text-slate-500">
            Each value averages the task’s primary metric over the same
            benchmark conditions. Coverage can differ between tasks. Open a task
            to see the comparison scope and every individual result.
          </p>
        </section>
      ) : (
        <p
          role="status"
          className="rounded-xl border border-slate-200 bg-white p-10 text-center text-slate-500"
        >
          No models match your search.
        </p>
      )}
    </div>
  );
}
