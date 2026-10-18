"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useSiteSearch } from "@/components/SiteSearch";
import { matchesSearch } from "@/lib/site-search";
import {
  BenchmarkTaskCard,
  CatalogNotice,
  ComparisonSteps,
  ScopeStrip,
  useBenchmarkCatalog,
} from "@/components/BenchmarkUI";
import { PROTOCOL_SCOPE } from "@/lib/benchmark-catalog";
import PageLoading from "@/components/PageLoading";

export default function HomePage() {
  const { tasks, settings, loading, unavailable, retry } =
    useBenchmarkCatalog();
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
  useEffect(() => {
    if (settings.site_title)
      document.title = `${settings.site_title} — Model Benchmarking Platform`;
  }, [settings.site_title]);

  if (loading) return <PageLoading label="Loading homepage" layout="home" />;

  return (
    <div className="benchmark-page space-y-9 pb-6 sm:space-y-12">
      <section className="grid items-center gap-8 pb-1 pt-3 lg:grid-cols-[1.1fr_0.9fr] lg:gap-10 lg:py-8">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-200/70 bg-amber-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.13em] text-amber-800">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Time series research, in perspective
          </div>
          <h1 className="text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.055em] text-slate-900 sm:text-5xl xl:text-[3.35rem]">
            {settings.hero_title_line1 || "Time series."}
            <br />
            <span className="text-amber-600">
              {settings.hero_title_highlight || "Measured together."}
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-500 sm:text-[15px]">
            {settings.site_subtitle ||
              "Explore how time-series models perform across tasks and datasets. Compare the same experimental settings, see the right metrics, and trace every result back to its run."}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/leaderboard" className="benchmark-button-primary">
              Explore benchmarks
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/leaderboard#how-to-compare"
              className="benchmark-button-secondary"
            >
              How to compare
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <p className="mt-5 text-xs text-slate-400">
            Dataset-level results · Task-specific metrics · Recorded experiment
            settings
          </p>
        </div>
        <div className="benchmark-signal relative overflow-hidden rounded-[1.5rem] border border-slate-200/90 bg-white p-6 shadow-sm shadow-slate-200/30 sm:p-7">
          <div className="flex items-center justify-between">
            <span className="benchmark-eyebrow">
              One experiment, in context
            </span>
            <span className="rounded-md bg-slate-50 px-2 py-1 font-mono text-xs text-slate-400">
              TIME →
            </span>
          </div>
          <svg
            viewBox="0 0 400 160"
            className="my-5 w-full"
            role="img"
            aria-label="Illustration of a time series with a lookback window and a future forecast horizon; not benchmark results"
          >
            <defs>
              <pattern
                id="signal-grid"
                width="25"
                height="30"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 25 0 L 0 0 0 30"
                  fill="none"
                  stroke="#edf1f5"
                  strokeWidth="1"
                />
              </pattern>
              <linearGradient id="forecast-fill" x1="0" x2="0" y1="0" y2="1">
                <stop stopColor="#f59e0b" stopOpacity=".16" />
                <stop offset="1" stopColor="#f59e0b" stopOpacity="0" />
              </linearGradient>
            </defs>
            <rect width="400" height="145" fill="url(#signal-grid)" />
            <rect
              x="275"
              width="125"
              height="145"
              fill="#fffbeb"
              opacity=".7"
            />
            <path
              d="M0 106 L14 111 L27 83 L40 91 L53 62 L65 75 L78 55 L91 85 L104 103 L117 90 L130 106 L143 74 L156 81 L169 47 L182 62 L195 40 L208 66 L221 85 L234 71 L247 89 L260 62 L275 70"
              fill="none"
              stroke="#64748b"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M275 70 L290 45 L305 59 L320 31 L335 52 L350 73 L365 58 L380 77 L400 49 L400 120 L380 130 L365 107 L350 124 L335 99 L320 82 L305 109 L290 96 L275 70Z"
              fill="url(#forecast-fill)"
            />
            <path
              d="M275 70 L290 59 L305 75 L320 55 L335 74 L350 98 L365 82 L380 102 L400 78"
              fill="none"
              stroke="#d97706"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="5 5"
            />
            <line
              x1="275"
              y1="4"
              x2="275"
              y2="145"
              stroke="#d4a258"
              strokeDasharray="3 4"
            />
            <circle
              cx="275"
              cy="70"
              r="4"
              fill="#d97706"
              stroke="white"
              strokeWidth="2"
            />
            <text
              x="100"
              y="159"
              fill="#94a3b8"
              fontSize="9"
              fontFamily="inherit"
            >
              LOOKBACK WINDOW
            </text>
            <text
              x="292"
              y="159"
              fill="#a16207"
              fontSize="9"
              fontFamily="inherit"
            >
              FORECAST HORIZON
            </text>
          </svg>
          <div className="grid grid-cols-3 divide-x divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/60 py-3 text-center">
            {[
              ["Task", "Forecasting"],
              ["Dataset", "ETTh1"],
              ["Metrics", "MSE · MAE"],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  {label}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-700">
                  {value}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-slate-400">
            Choose the question before comparing the answers.
          </p>
        </div>
      </section>

      <section aria-label="Planned protocol coverage">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="benchmark-eyebrow">The benchmark at a glance</p>
          <p className="text-xs text-slate-400">
            Planned scope · {PROTOCOL_SCOPE.name}
          </p>
        </div>
        <ScopeStrip />
      </section>
      {unavailable && <CatalogNotice onRetry={retry} />}
      <section>
        <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="benchmark-eyebrow">Explore by task</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
              What are you working on?
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Five different questions. A clear place to compare each one.
            </p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((task, index) => (
            <BenchmarkTaskCard
              key={task.name}
              task={{
                ...task,
                description:
                  settings[`task_desc_${task.name}`] || task.description,
              }}
              number={index + 1}
            />
          ))}
          {!query && (
            <div className="flex flex-col justify-between rounded-2xl bg-[#12213a] p-6 text-white">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.17em] text-amber-300">
                  Look beyond a single score
                </p>
                <h3 className="mt-5 text-xl font-medium leading-snug tracking-tight">
                  The details make
                  <br />
                  the comparison.
                </h3>
                <p className="mt-3 text-sm leading-6 text-slate-300">
                  Explore datasets, match the evaluation settings, and read the
                  metrics in context.
                </p>
              </div>
              <Link
                href="/leaderboard#how-to-compare"
                className="mt-8 inline-flex items-center gap-2 text-xs font-medium text-amber-200"
              >
                A guide to reading results
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500">
            No task or dataset matches “{query}”.{" "}
            <button
              onClick={() => setQuery("")}
              className="font-medium text-amber-700 underline"
            >
              Clear search
            </button>
          </div>
        )}
      </section>
      <ComparisonSteps />
    </div>
  );
}
