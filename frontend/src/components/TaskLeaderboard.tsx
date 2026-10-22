import Link from "next/link";
import { Trophy } from "lucide-react";
import type { MetricConfig } from "@/services/api";
import { formatMetric, type TaskLeaderboard } from "@/lib/benchmark-results";
import { matchesSearch } from "@/lib/site-search";

export function LeaderboardEmpty() {
  return (
    <div
      role="status"
      className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center"
    >
      <Trophy
        aria-hidden="true"
        className="mx-auto mb-4 h-8 w-8 text-slate-400"
      />
      <h2 className="text-xl font-semibold text-slate-900">
        Results coming soon
      </h2>
      <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-slate-500">
        Model rankings will appear here once benchmark results are published.
      </p>
    </div>
  );
}

export function LeaderboardError({ retry }: { retry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900"
    >
      <p>We couldn’t load the leaderboard.</p>
      <button onClick={retry} className="font-semibold underline">
        Try again
      </button>
    </div>
  );
}

export default function TaskLeaderboardTable({
  summary,
  metric,
  query,
}: {
  summary: TaskLeaderboard;
  metric: MetricConfig;
  query: string;
}) {
  const rows = summary.rows.filter((row) =>
    matchesSearch(query, row.model, metric.name),
  );
  if (!rows.length)
    return (
      <p
        role="status"
        className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-600"
      >
        No models match your search.
      </p>
    );
  return (
    <section
      aria-label="Model leaderboard"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
    >
      <div
        className="overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="Scrollable model rankings"
      >
        <table className="benchmark-table w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-3 sm:px-5 sm:py-3.5 font-medium">
                Rank
              </th>
              <th scope="col" className="px-4 py-3 sm:px-5 sm:py-3.5 font-medium">
                Model
              </th>
              <th scope="col" className="px-4 py-3 sm:px-5 sm:py-3.5 text-right font-medium">
                Average {metric.name} {metric.higher_is_better ? "↑" : "↓"}
              </th>
              <th scope="col" className="px-4 py-3 sm:px-5 sm:py-3.5 text-right font-medium">
                Coverage
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.model}>
                <td className="px-4 py-3 sm:px-5 sm:py-3 font-mono text-slate-500">
                  {row.rank ?? "—"}
                </td>
                <th scope="row" className="px-4 py-3 sm:px-5 sm:py-3 font-semibold">
                  <Link
                    className="text-slate-900 hover:text-amber-700 hover:underline"
                    href={`/models/${encodeURIComponent(row.model)}`}
                  >
                    {row.model}
                  </Link>
                </th>
                <td className="px-4 py-3 sm:px-5 sm:py-3 text-right font-mono text-slate-800">
                  {row.score === null
                    ? "Not comparable"
                    : formatMetric(row.score, metric.name)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 sm:px-5 sm:py-3 text-right text-slate-500">
                  {row.coverage} / {row.total}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-slate-100 px-5 py-4 text-xs leading-6 text-slate-500">
        {metric.higher_is_better ? "Higher" : "Lower"} is better. Rankings
        average {metric.name} across the same {summary.comparisons} benchmark
        conditions
        {summary.datasets > 1 ? ` on ${summary.datasets} datasets` : ""}.
        {summary.sharedCoverage &&
          " The comparison uses the coverage shared by the largest group of models with identical conditions."}
        {" "}Models without every selected condition stay unranked. All published
        scores are available in individual experiments below.
      </p>
    </section>
  );
}
