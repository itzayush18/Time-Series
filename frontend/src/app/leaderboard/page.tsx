'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { api, OverallLeaderboardEntry, TaskConfig } from '@/services/api';
import { directionLabel, metricNames, taskLabel, taskTheme, useTaskConfigs } from '@/lib/tasks';
import {
  AlertCircle, TrendingUp, Search, ChevronUp, ChevronDown,
  ChevronLeft, ChevronRight, ExternalLink, Layers, CheckCircle2
} from 'lucide-react';

const OVERALL = '__overall__';
const PAGE_SIZE = 50;

/* ─── Rank badge ─────────────────────────────────────────────────────────── */
function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return (
    <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-amber-400 text-amber-950 text-sm font-black ring-2 ring-amber-200 shadow-sm">1</span>
  );
  if (rank === 2) return (
    <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-slate-300 text-slate-800 text-sm font-black ring-2 ring-slate-200 shadow-sm">2</span>
  );
  if (rank === 3) return (
    <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-orange-300 text-orange-950 text-sm font-black ring-2 ring-orange-100 shadow-sm">3</span>
  );
  return (
    <span className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-slate-100 text-slate-600 text-sm font-semibold">{rank}</span>
  );
}

/* ─── Main page ──────────────────────────────────────────────────────────── */
export default function LeaderboardPage() {
  const [data, setData] = useState<OverallLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeKey, setActiveKey] = useState<string>(OVERALL);
  const [search, setSearch] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  // The page number is stored with the tab+query it belongs to, so switching
  // either resets to page 1 by comparison instead of an effect that setStates.
  const [pageState, setPageState] = useState({ key: '', page: 1 });

  // Task tabs, metric columns and sort directions all come from task_metrics via
  // GET /tasks/config, so an admin-created task appears here on its own.
  const { configs, error: configError } = useTaskConfigs();

  const config: TaskConfig | undefined = useMemo(
    () => configs.find(c => c.name === activeKey),
    [configs, activeKey]
  );
  const isOverall = activeKey === OVERALL;

  /** Metric columns for the active tab; the ranking metric is first. */
  const metrics = useMemo(() => (isOverall ? [] : metricNames(config)), [isOverall, config]);
  const primaryMetric = isOverall ? 'Composite Score' : (metrics[0] ?? '');
  const higherIsBetter = isOverall
    ? true
    : (config?.metrics.find(m => m.name === primaryMetric)?.higher_is_better ?? false);

  const theme = taskTheme(isOverall ? 'overall' : activeKey);
  const label = isOverall ? 'Overall Ranking' : taskLabel(activeKey);
  const description = isOverall
    ? 'Cross-task composite performance score normalised across every benchmark task.'
    : (config?.description || `Benchmark results for ${label}.`);

  useEffect(() => {
    api.getOverallLeaderboard()
      .then(setData)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Failed to load leaderboard.'))
      .finally(() => setLoading(false));
  }, []);

  /** Score used for ranking: composite on the overall tab, otherwise the task's
   *  primary metric. */
  function rankValue(entry: OverallLeaderboardEntry): number | null {
    if (isOverall) return entry.overall_score;
    return entry.scores?.[activeKey] ?? null;
  }

  function metricValue(entry: OverallLeaderboardEntry, metric: string): number | null {
    return entry.metric_scores?.[activeKey]?.[metric] ?? null;
  }

  const sorted = useMemo(() => {
    const q = search.toLowerCase().trim();
    let rows = data.filter(d => d.model_name.toLowerCase().includes(q));

    // On a task tab, only models with a result for that task.
    if (!isOverall) {
      rows = rows.filter(d => d.metric_scores?.[activeKey] !== undefined);
    }

    const missing = higherIsBetter ? -Infinity : Infinity;
    return [...rows].sort((a, b) => {
      const av = (isOverall ? a.overall_score : a.scores?.[activeKey]) ?? missing;
      const bv = (isOverall ? b.overall_score : b.scores?.[activeKey]) ?? missing;
      const desc = sortDir === 'desc';
      if (!higherIsBetter) return desc ? av - bv : bv - av;
      return desc ? bv - av : av - bv;
    });
  }, [data, search, sortDir, activeKey, isOverall, higherIsBetter]);

  const pageKey = `${activeKey}|${search}`;
  const page = pageState.key === pageKey ? pageState.page : 1;
  const setPage = (next: number | ((p: number) => number)) =>
    setPageState({ key: pageKey, page: typeof next === 'function' ? next(page) : next });

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const paged = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  function scoreText(entry: OverallLeaderboardEntry) {
    const v = rankValue(entry);
    return v === null ? '—' : v.toFixed(isOverall ? 1 : 4);
  }

  function switchTab(key: string) {
    setActiveKey(key);
    const cfg = configs.find(c => c.name === key);
    const primary = key === OVERALL ? null : metricNames(cfg)[0];
    const higher = key === OVERALL
      ? true
      : (cfg?.metrics.find(m => m.name === primary)?.higher_is_better ?? false);
    setSortDir(higher ? 'desc' : 'asc');
  }

  // Rank | Model | Supported tasks | one column per metric (or the composite).
  const gridTemplate = `3.5rem minmax(0,1.4fr) minmax(0,1.8fr) ${
    isOverall ? '8rem' : metrics.map(() => '6.5rem').join(' ') || '8rem'
  }`;

  /* ── Error state ─────────────────────────────────────────────────────────── */
  if (error) return (
    <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
      <div className="h-14 w-14 rounded-2xl bg-rose-50 flex items-center justify-center">
        <AlertCircle className="h-7 w-7 text-rose-500" />
      </div>
      <div>
        <h2 className="text-base font-bold text-slate-800">Failed to load leaderboard</h2>
        <p className="text-sm text-slate-500 mt-1 max-w-sm">{error}</p>
      </div>
      <button onClick={() => window.location.reload()}
        className="mt-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white text-sm font-semibold hover:opacity-90 transition-opacity">
        Retry
      </button>
    </div>
  );

  /* ── Main render ─────────────────────────────────────────────────────────── */
  return (
    <div className="space-y-6">

      {/* ── Page header ─────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600 ring-1 ring-amber-200">
              <TrendingUp className="h-5 w-5" />
            </span>
            Time Series Model Leaderboard
          </h1>
          <p className="text-sm text-slate-500 mt-1.5">
            Comprehensive benchmark results across {data.length} registered time series models and foundation architectures.
          </p>
        </div>

        {/* Search */}
        <div className="relative shrink-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search model…"
            className="w-64 pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] transition-colors shadow-sm"
          />
        </div>
      </div>

      {configError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          Could not load task configuration — showing the overall ranking only.
        </div>
      )}

      {/* ── Task selector tabs, one per task in the database ─────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[{ name: OVERALL, metrics: [] as string[] }, ...configs.map(c => ({ name: c.name, metrics: metricNames(c) }))].map(t => {
          const isActive = t.name === activeKey;
          const tTheme = taskTheme(t.name === OVERALL ? 'overall' : t.name);
          const tLabel = t.name === OVERALL ? 'Overall Ranking' : taskLabel(t.name);
          const tMetrics = t.name === OVERALL ? 'Composite Score' : (t.metrics.join(', ') || 'Any metric');
          return (
            <button
              key={t.name}
              onClick={() => switchTab(t.name)}
              className={`relative flex flex-col items-start justify-between min-h-[112px] gap-2 rounded-2xl border p-3.5 text-left transition-all duration-200 hover:shadow-md focus:outline-none ${
                isActive
                  ? `${tTheme.tabActive} border-transparent shadow-lg scale-[1.02]`
                  : `${tTheme.card} text-slate-700`
              }`}
            >
              <span className={`h-8 w-8 rounded-xl flex items-center justify-center ring-1 text-xs font-bold transition-colors ${
                isActive ? 'bg-white/20 ring-white/30 text-white' : `bg-white ring-black/5 ${tTheme.text}`
              }`}>
                {t.name === OVERALL ? <TrendingUp className="h-4 w-4" /> : <Layers className="h-4 w-4" />}
              </span>

              <div className="min-w-0 w-full">
                <p className={`text-xs font-extrabold leading-tight ${isActive ? 'text-white' : 'text-slate-900'}`}>
                  {tLabel}
                </p>
                <p className={`text-[10px] font-semibold mt-1 tracking-tight truncate ${isActive ? 'text-white/90' : 'text-slate-500'}`} title={tMetrics}>
                  {tMetrics}
                </p>
              </div>

              {isActive && (
                <span className="absolute top-3 right-3 h-2 w-2 rounded-full bg-white animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      {/* ── Active task header info & metric highlight box ─────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <span className={`h-11 w-11 rounded-2xl flex items-center justify-center ring-1 shrink-0 ${theme.iconBg}`}>
            {isOverall ? <TrendingUp className="h-4 w-4" /> : <Layers className="h-4 w-4" />}
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-slate-900">{label}</h2>
              <span className="text-xs px-2 py-0.5 rounded-md font-semibold bg-slate-100 text-slate-600">
                {sorted.length} models evaluated
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{description}</p>
          </div>
        </div>

        {/* Metrics this task is evaluated on, ranking metric starred */}
        <div className="flex items-center gap-3 flex-wrap lg:justify-end">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Metrics:</span>
            <div className="flex items-center gap-1">
              {(isOverall ? ['Composite Score'] : metrics).map(m => {
                const isPrimary = !isOverall && m === primaryMetric;
                return (
                  <span
                    key={m}
                    className={`text-xs px-2 py-0.5 rounded-md font-bold ${
                      isPrimary
                        ? 'bg-amber-100 text-amber-800 border border-amber-200'
                        : 'bg-white text-slate-700 border border-slate-200'
                    }`}
                    title={isPrimary ? 'Primary ranking metric' : 'Evaluation metric'}
                  >
                    {m}{isPrimary && ' ★'}
                  </span>
                );
              })}
              {!isOverall && metrics.length === 0 && (
                <span className="text-xs text-slate-400 font-medium">not configured</span>
              )}
            </div>
            <span className="text-[11px] text-slate-400 font-medium ml-1">
              ({isOverall ? 'pts' : directionLabel(higherIsBetter)})
            </span>
          </div>

          {!isOverall && (
            <Link
              href={`/leaderboard/${activeKey}`}
              className="flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline px-3 py-2 bg-amber-50 rounded-xl border border-amber-200"
            >
              <span>View Datasets Breakdown</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          )}

          <button
            onClick={() => setSortDir(d => (d === 'asc' ? 'desc' : 'asc'))}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-sm"
          >
            {sortDir === 'desc'
              ? <><ChevronDown className="h-3.5 w-3.5 text-slate-500" />{higherIsBetter ? 'Highest first' : 'Lowest first'}</>
              : <><ChevronUp className="h-3.5 w-3.5 text-slate-500" />{higherIsBetter ? 'Lowest first' : 'Highest first'}</>
            }
          </button>
        </div>
      </div>

      {/* ── Table card ───────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">

        {/* Table head */}
        <div
          className="grid gap-2 px-5 py-3.5 bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500"
          style={{ gridTemplateColumns: gridTemplate }}
        >
          <p className="text-center">#</p>
          <p>Model Architecture</p>
          <p>Supported Tasks</p>
          {isOverall || metrics.length === 0 ? (
            <p className="text-right pr-2">{isOverall ? 'Composite' : 'Score'}</p>
          ) : (
            metrics.map(m => (
              <p key={m} className="text-right pr-2" title={m === primaryMetric ? 'Primary ranking metric' : undefined}>
                {m}{m === primaryMetric && ' ★'}
              </p>
            ))
          )}
        </div>

        {/* Rows */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20">
            <svg className="animate-spin h-8 w-8 text-amber-500" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            <span className="text-sm font-medium text-slate-500">Loading leaderboard benchmarks…</span>
          </div>
        ) : paged.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-400 font-medium">
            No models found matching your search.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {paged.map((entry, idx) => {
              const rank = (page - 1) * PAGE_SIZE + idx + 1;

              return (
                <div
                  key={entry.model_name}
                  className={`group grid gap-2 px-5 py-3.5 items-center transition-colors hover:bg-slate-50/80 ${
                    rank <= 3 ? 'bg-amber-50/20' : ''
                  }`}
                  style={{ gridTemplateColumns: gridTemplate }}
                >
                  {/* Rank */}
                  <div className="flex justify-center">
                    <RankBadge rank={rank} />
                  </div>

                  {/* Model name + link */}
                  <div className="flex flex-col min-w-0 pr-2">
                    <Link
                      href={`/models/${entry.model_name}`}
                      className="text-sm font-bold text-slate-900 hover:text-[var(--accent)] transition-colors truncate"
                    >
                      {entry.model_name}
                    </Link>
                  </div>

                  {/* Supported task badges, labelled and coloured from the task name.
                      The active task is marked with weight and a ring, never a
                      different hue — a task must read the same colour everywhere. */}
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    {(entry.supported_tasks ?? []).map(tName => (
                      <span
                        key={tName}
                        className={`text-[10px] px-2 py-0.5 rounded-md border ${taskTheme(tName).badge} ${
                          tName === activeKey ? 'font-bold ring-1 ring-slate-900/15' : 'font-semibold'
                        }`}
                      >
                        {taskLabel(tName)}
                      </span>
                    ))}
                    {(entry.supported_tasks ?? []).length === 0 && (
                      <span className="text-[10px] text-slate-400 font-medium">—</span>
                    )}
                  </div>

                  {/* One cell per metric, or the composite score */}
                  {isOverall || metrics.length === 0 ? (
                    <div className="text-right pr-2">
                      <span className="text-sm font-black tabular-nums text-slate-900">{scoreText(entry)}</span>
                    </div>
                  ) : (
                    metrics.map(m => {
                      const v = metricValue(entry, m);
                      return (
                        <div key={m} className="text-right pr-2">
                          <span className={`text-sm tabular-nums ${
                            m === primaryMetric ? 'font-black text-slate-900' : 'font-medium text-slate-500'
                          }`}>
                            {v === null ? '—' : v.toFixed(4)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Table footer / pagination */}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-100 bg-slate-50">
            <span className="text-xs text-slate-500 font-medium">
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, sorted.length)} of {sorted.length} models
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="h-8 w-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center disabled:opacity-40 hover:bg-slate-50 transition-colors shadow-sm"
              >
                <ChevronLeft className="h-4 w-4 text-slate-600" />
              </button>

              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const p = Math.max(1, Math.min(Math.max(1, totalPages - 4), page - 2)) + i;
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`h-8 w-8 rounded-lg text-xs font-bold transition-colors ${
                      p === page
                        ? 'bg-slate-900 text-white border-transparent shadow-sm'
                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}

              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="h-8 w-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center disabled:opacity-40 hover:bg-slate-50 transition-colors shadow-sm"
              >
                <ChevronRight className="h-4 w-4 text-slate-600" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Top Performers Spotlight Cards ────────────────────────────────── */}
      {!loading && paged.length >= 3 && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Top Performers — {label}
            </h3>
            <span className="text-xs text-slate-400 font-medium">Ranked by {primaryMetric || 'score'}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {paged.slice(0, 3).map((entry, i) => {
              const medals = ['🥇 1st Place', '🥈 2nd Place', '🥉 3rd Place'];
              const borderColors = ['border-amber-200 bg-amber-50/20', 'border-slate-200 bg-slate-50/40', 'border-orange-200 bg-orange-50/20'];
              return (
                <div key={entry.model_name} className={`bg-white border rounded-2xl p-4 shadow-sm hover:shadow-md transition-all ${borderColors[i]}`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-700">{medals[i]}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700">
                      Rank #{i + 1}
                    </span>
                  </div>
                  <Link
                    href={`/models/${entry.model_name}`}
                    className="text-base font-extrabold text-slate-900 hover:text-[var(--accent)] transition-colors block truncate"
                  >
                    {entry.model_name}
                  </Link>

                  {/* Every metric for this task, not just the ranking one */}
                  <div className="mt-3 space-y-1">
                    {(isOverall || metrics.length === 0 ? [primaryMetric || 'Score'] : metrics).map(m => {
                      const v = isOverall || metrics.length === 0 ? rankValue(entry) : metricValue(entry, m);
                      const isPrimary = m === primaryMetric;
                      return (
                        <div key={m} className="flex items-center justify-between">
                          <span className="text-[10px] text-slate-400 font-bold uppercase">{m}</span>
                          <span className={`tabular-nums ${isPrimary ? `text-lg font-black ${theme.text}` : 'text-sm font-semibold text-slate-600'}`}>
                            {v === null ? '—' : v.toFixed(isOverall ? 1 : 4)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Platform Standards Footer ─────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 pt-3 border-t border-slate-200">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          <span>All scores reflect verified empirical results from published papers and benchmark evaluations.</span>
        </div>
      </div>
    </div>
  );
}
