"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Database,
  FileText,
  Search,
} from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { adminApi } from "@/services/api";
import { cmsPages, type CmsPage } from "@/lib/cms-pages";
import { hasGuideContent } from "@/lib/guide-content";

export default function AdminPagesPage() {
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  useEffect(() => {
    let active = true;
    Promise.all([
      adminApi.listPages(),
      adminApi.listTasks(),
      adminApi.listDatasets(),
    ])
      .then(([p, t, d]) => {
        if (active) {
          setPages(cmsPages(p, t, d));
          setError("");
        }
      })
      .catch(() => {
        if (active)
          setError("We could not load your guides. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  const filtered = pages.filter(
    (p) =>
      (filter === "all" || p.kind === filter) &&
      `${p.title} ${p.slug}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <AdminLayout>
      <div className="mx-auto max-w-6xl space-y-7">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="content-eyebrow">Content studio</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
              Guide pages
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
              Manage introductions, task explanations and dataset documentation.
              Every editor opens the content shown on the public page.
            </p>
          </div>
          <Link href="/guide" target="_blank" className="content-button">
            Visit guide
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </header>
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
          <div
            role="group"
            aria-label="Guide type"
            className="flex flex-wrap gap-1"
          >
            {[
              ["all", "All guides"],
              ["page", "Pages"],
              ["task", "Tasks"],
              ["dataset", "Datasets"],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                aria-pressed={filter === value}
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${filter === value ? "bg-slate-900 text-white" : "text-slate-500 hover:bg-slate-50"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative sm:w-64">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              aria-label="Search guide pages"
              className="content-input !pl-9"
              placeholder="Search guides…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800"
          >
            {error}
            <button
              type="button"
              className="content-button ml-3"
              onClick={() => setAttempt((n) => n + 1)}
            >
              Try again
            </button>
          </div>
        ) : loading ? (
          <div
            role="status"
            className="h-64 animate-pulse rounded-xl bg-slate-100"
            aria-label="Loading guides"
          />
        ) : (
          <>
            <p role="status" className="text-xs text-slate-500">
              {filtered.length} of {pages.length} guides
            </p>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((p) => {
                const Icon =
                  p.kind === "dataset"
                    ? Database
                    : p.kind === "task"
                      ? BookOpen
                      : FileText;
                const status =
                  p.kind === "page"
                    ? p.record.is_published === false
                      ? "Draft"
                      : "Published"
                    : hasGuideContent(p.content)
                      ? "Has content"
                      : "Needs content";
                return (
                  <Link
                    key={p.slug}
                    href={`/admin/pages/${encodeURIComponent(p.slug)}`}
                    className="group flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-amber-400 focus-visible:outline-2 focus-visible:outline-amber-600"
                  >
                    <div className="mb-4 flex items-center justify-between">
                      <Icon className="h-5 w-5 text-slate-400" />
                      <span
                        className={`rounded-full px-2 py-1 text-[10px] font-medium ${status === "Has content" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}
                      >
                        {status}
                      </span>
                    </div>
                    <h2 className="break-words text-base font-semibold leading-6 text-slate-900">
                      {p.title}
                    </h2>
                    <p className="mt-2 text-xs text-slate-500">
                      {p.kind === "dataset"
                        ? "Dataset documentation · shared across tasks"
                        : p.kind === "task"
                          ? "Task guide"
                          : "Standalone page"}
                    </p>
                    <span className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-slate-600 group-hover:text-amber-700">
                      Edit guide
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  </Link>
                );
              })}
            </div>
            {filtered.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-200 py-16 text-center text-sm text-slate-500">
                No guides match your search.
              </p>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}
