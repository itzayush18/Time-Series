"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Box,
  Database,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  fileApi,
  type DatasetSubmission,
  type ModelSubmission,
} from "@/services/api";
import { taskLabel } from "@/lib/tasks";
import { contentLink } from "@/lib/guide-content";

type Submission = DatasetSubmission | ModelSubmission;
const statuses: Record<string, { label: string; style: string }> = {
  pending: {
    label: "Pending review",
    style: "border-amber-200 bg-amber-50 text-amber-800",
  },
  approved: {
    label: "Approved",
    style: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  rejected: {
    label: "Rejected",
    style: "border-red-200 bg-red-50 text-red-700",
  },
  deletion_requested: {
    label: "Deletion requested",
    style: "border-slate-200 bg-slate-100 text-slate-600",
  },
};
export function SubmissionStatus({ status }: { status: string }) {
  const item = statuses[status] || {
    label: status.replace(/_/g, " "),
    style: "border-slate-200 bg-slate-50 text-slate-500",
  };
  return (
    <span
      className={`inline-flex shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-medium ${item.style}`}
    >
      {item.label}
    </span>
  );
}
function date(value: string | null) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";
}
export function FileLink({ submission }: { submission: Submission }) {
  const file = submission.file;
  if (!file) return null;
  const bytes = file.file_size_bytes;
  const size =
    bytes >= 1024 * 1024
      ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
      : bytes >= 1024
        ? `${(bytes / 1024).toFixed(1)} KB`
        : `${bytes} B`;
  return (
    <a
      href={fileApi.getDownloadUrl(file.uuid)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50"
    >
      <Download className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      <span className="truncate">{file.original_filename}</span>
      <span className="shrink-0 text-[10px] text-slate-400">{size}</span>
      <span className="sr-only">Download attachment</span>
    </a>
  );
}
export default function SubmissionList({
  kind,
  items,
  loading,
  error,
  onRefresh,
  onEdit,
  onAction,
}: {
  kind: "dataset" | "model";
  items: Submission[];
  loading: boolean;
  error: string;
  onRefresh: () => void;
  onEdit: (item: ModelSubmission) => void;
  onAction: (
    action:
      | "delete-dataset"
      | "delete-model"
      | "request-deletion"
      | "cancel-deletion",
    item: Submission,
  ) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const isModel = kind === "model";
  const Icon = isModel ? Box : Database;
  const createHref = `/account?tab=submit-${kind}`;
  const filtered = items.filter(
    (item) =>
      (status === "all" || item.approval_status === status) &&
      `${item.name} ${item.description ?? ""} ${"domain" in item ? item.domain : (item.paper_title ?? "")} ${(item.supported_tasks ?? []).join(" ")}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            Your {isModel ? "models" : "datasets"}
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {isModel
              ? "Track your model proposals, updates and review feedback."
              : "Track the datasets you have submitted and their review feedback."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={`Refresh ${kind} submissions`}
            title="Refresh submissions"
            onClick={onRefresh}
            disabled={loading}
            className="content-button"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </button>
          <Link
            href={createHref}
            className="content-button content-button-primary"
          >
            <Plus className="h-3.5 w-3.5" />
            Submit {kind}
          </Link>
        </div>
      </div>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700"
        >
          {error}
          {items.length > 0 && " Showing previously loaded submissions."}
          <button
            type="button"
            className="ml-2 font-semibold underline"
            onClick={onRefresh}
          >
            Try again
          </button>
        </div>
      )}
      {!loading && items.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              aria-label={`Search ${kind} submissions`}
              className="content-input content-input-search"
              value={query}
              placeholder={`Search your ${isModel ? "models" : "datasets"}…`}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <select
            aria-label={`Filter ${kind} submissions by status`}
            className="content-input sm:max-w-48"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="all">All statuses</option>
            {Object.entries(statuses)
              .filter(([key]) => isModel || key !== "deletion_requested")
              .map(([key, item]) => (
                <option key={key} value={key}>
                  {item.label}
                </option>
              ))}
          </select>
        </div>
      )}
      {loading ? (
        <div
          role="status"
          aria-label={`Loading ${kind} submissions`}
          className="space-y-3"
        >
          <span className="sr-only">Loading submissions…</span>
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 rounded-xl border border-slate-100 bg-white motion-safe:animate-pulse"
            />
          ))}
        </div>
      ) : !filtered.length && !error ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
          <Icon className="mx-auto h-6 w-6 text-slate-400" />
          <h3 className="mt-4 text-sm font-semibold">
            {items.length
              ? "No matching submissions"
              : `No ${kind} submissions yet`}
          </h3>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-slate-500">
            {items.length
              ? "Try another search or choose a different status."
              : `Submit a ${kind} for review. Your progress and feedback will appear here.`}
          </p>
          {items.length ? (
            <button
              type="button"
              className="content-button mt-5"
              onClick={() => {
                setQuery("");
                setStatus("all");
              }}
            >
              Clear filters
            </button>
          ) : (
            <Link href={createHref} className="content-button mt-5">
              Create your first submission
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <article
              key={item.uuid}
              className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="break-words text-base font-semibold text-slate-900">
                    {item.name}
                  </h3>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Submitted {date(item.created_at)}
                    {"domain" in item && ` · ${item.domain}`}
                  </p>
                </div>
                <SubmissionStatus status={item.approval_status} />
              </div>
              {item.description && (
                <p className="mt-4 whitespace-pre-line break-words text-sm leading-6 text-slate-500">
                  {item.description}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs leading-5 text-slate-500">
                {"domain" in item ? (
                  <>
                    <span>{item.frequency}</span>
                    <span>{item.variables_count} variables</span>
                    <span>{item.time_series_count} series</span>
                  </>
                ) : (
                  (item.supported_tasks ?? []).map((name) => (
                    <span key={name}>{taskLabel(name)}</span>
                  ))
                )}
              </div>
              {item.admin_notes && (
                <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-700">
                    Reviewer feedback
                    {item.reviewed_by_username &&
                      ` · ${item.reviewed_by_username}`}
                  </p>
                  <p className="mt-2 whitespace-pre-line break-words text-xs leading-6 text-slate-500">
                    {item.admin_notes}
                  </p>
                </div>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <FileLink submission={item} />
                {item.paper_url && contentLink(item.paper_url) && (
                  <a
                    href={contentLink(item.paper_url)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="content-button"
                  >
                    Paper
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
                {"github_url" in item &&
                  item.github_url &&
                  contentLink(item.github_url) && (
                    <a
                      href={contentLink(item.github_url)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="content-button"
                    >
                      Code
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  )}
                {isModel && item.approval_status !== "deletion_requested" && (
                  <button
                    type="button"
                    disabled={Boolean(error)}
                    onClick={() => onEdit(item as ModelSubmission)}
                    className="content-button"
                  >
                    Edit model
                  </button>
                )}
                {isModel && item.approval_status === "approved" && (
                  <button
                    type="button"
                    disabled={Boolean(error)}
                    onClick={() => onAction("request-deletion", item)}
                    className="content-button"
                  >
                    Request deletion
                  </button>
                )}
                {isModel && item.approval_status === "deletion_requested" && (
                  <button
                    type="button"
                    disabled={Boolean(error)}
                    onClick={() => onAction("cancel-deletion", item)}
                    className="content-button"
                  >
                    Cancel deletion request
                  </button>
                )}
                {item.approval_status === "pending" && (
                  <button
                    type="button"
                    disabled={Boolean(error)}
                    onClick={() =>
                      onAction(
                        isModel ? "delete-model" : "delete-dataset",
                        item,
                      )
                    }
                    className="ml-auto rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                  >
                    Delete draft
                  </button>
                )}
              </div>
              {item.authors?.length ||
              item.tags?.length ||
              item.publication_year ||
              ("doi" in item && (item.doi || item.license)) ? (
                <details className="mt-5 border-t border-slate-100 pt-4">
                  <summary className="cursor-pointer text-xs font-medium text-slate-500">
                    Research details
                  </summary>
                  <dl className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
                    {[
                      ["Authors", item.authors?.join(", ")],
                      ["Publication year", item.publication_year],
                      ["Tags", item.tags?.join(", ")],
                      ["License", "license" in item ? item.license : null],
                      ["DOI", "doi" in item ? item.doi : null],
                    ]
                      .filter(([, value]) => value)
                      .map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-slate-400">{label}</dt>
                          <dd className="mt-1 break-words text-slate-600">
                            {value}
                          </dd>
                        </div>
                      ))}
                  </dl>
                </details>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
