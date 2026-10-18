"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Database } from "lucide-react";
import { useSiteSearch } from "@/components/SiteSearch";
import { matchesSearch } from "@/lib/site-search";
import { api, type DatasetRead } from "@/services/api";
import { GuideBreadcrumb } from "@/components/GuideUI";
import { datasetGuideHref, hasGuideContent } from "@/lib/guide-content";
import { BENCHMARK_TASKS } from "@/lib/benchmark-catalog";

export default function DatasetsIndex() {
  const [data, setData] = useState<DatasetRead[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { query, setQuery } = useSiteSearch();
  const [domain, setDomain] = useState("");
  useEffect(() => {
    let active = true;
    api
      .getDatasets()
      .then((d) => {
        if (active) {
          setData(d);
          setError(false);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const filtered = (data ?? []).filter(
    (d) =>
      (!domain || d.domain === domain) &&
      matchesSearch(query, d.name, d.domain, d.description ?? ""),
  );
  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <div>
        <GuideBreadcrumb label="Dataset library" />
        <p className="content-eyebrow">
          <Database className="h-3.5 w-3.5" />
          Dataset library
        </p>
        <h1 className="content-title mt-4">Know your data.</h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-slate-500">
          Browse the published catalogue for dataset descriptions, dimensions
          and detailed guides.
        </p>
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row">
        <select
          aria-label="Dataset domain"
          className="content-input sm:!w-48"
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
        >
          <option value="">All domains</option>
          {[...new Set((data ?? []).map((d) => d.domain).filter(Boolean))]
            .sort()
            .map((d) => (
              <option key={d}>{d}</option>
            ))}
        </select>
      </div>
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800"
        >
          The dataset library is unavailable right now.
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="content-button ml-3"
          >
            Try again
          </button>
        </div>
      ) : data === null ? (
        <div
          role="status"
          aria-label="Loading datasets"
          className="h-64 animate-pulse rounded-xl bg-slate-100"
        />
      ) : (
        <>
          <p role="status" className="text-xs text-slate-500">
            {filtered.length} {filtered.length === 1 ? "dataset" : "datasets"}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {filtered.map((d) => {
              const task = BENCHMARK_TASKS.find((t) =>
                t.datasets.includes(d.name),
              );
              return (
                <Link
                  key={d.id}
                  href={datasetGuideHref(d.name, task?.name)}
                  className="group rounded-2xl border border-slate-200 bg-white p-6 hover:border-amber-400"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs text-amber-700">
                      {d.domain || "Dataset"}
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </div>
                  <h2 className="mt-3 break-words text-lg font-semibold text-slate-900">
                    {d.name}
                  </h2>
                  <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                    {d.description ||
                      "Explore dataset details and available documentation."}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                    <span>{d.variables_count} variables</span>
                    <span>{d.frequency || "Frequency unspecified"}</span>
                    <span className="ml-auto text-slate-600">
                      {hasGuideContent(d.content)
                        ? "Read guide"
                        : "View details"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
          {filtered.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-200 p-12 text-center text-sm text-slate-500">
              {data.length
                ? "No datasets match these filters."
                : "Published datasets will appear here."}
              {(query || domain) && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setDomain("");
                  }}
                  className="content-button mt-4 block mx-auto"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
