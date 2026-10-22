"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import PageLoading from "@/components/PageLoading";
import AdminLayout from "@/components/admin/AdminLayout";
import EvaluationPanel from "@/components/admin/EvaluationPanel";
import AdminDialog, { ConfirmAction } from "@/components/Dialog";
import {
  adminApi,
  fileApi,
  errorMessage,
  ModelSubmission,
  ModelAuditLogEntry,
} from "@/services/api";
import { taskLabel, useTaskConfigs } from "@/lib/tasks";
import {
  Clock3,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  History,
  ExternalLink,
  Eye,
  ShieldCheck,
  ShieldAlert,
  Search,
  User,
  Calendar,
  X,
  Download,
  Trash2,
} from "lucide-react";

const STATUS_TABS = [
  { id: "pending", label: "Pending" },
  { id: "deletion_requested", label: "Deletion Requests" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "all", label: "All" },
];

function ModelRequestsContent() {
  const params = useSearchParams();
  // Task checkboxes come from task_metrics via GET /tasks/config.
  const { configs: taskConfigs } = useTaskConfigs();
  const [submissions, setSubmissions] = useState<ModelSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [extrasError, setExtrasError] = useState("");
  const inspectorRequest = useRef(0);
  const closeInspector = () => {
    inspectorRequest.current++;
    setSelectedSub(null);
  };
  const [filterStatus, setFilterStatus] = useState<string>(
    STATUS_TABS.some((tab) => tab.id === params.get("status"))
      ? params.get("status")!
      : "pending",
  );
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Inspector modal state
  const [selectedSub, setSelectedSub] = useState<ModelSubmission | null>(null);
  const [auditLogs, setAuditLogs] = useState<ModelAuditLogEntry[]>([]);
  const [loadingExtras, setLoadingExtras] = useState(false);

  // Review action state
  const [reviewNotes, setReviewNotes] = useState("");
  const [editedTasks, setEditedTasks] = useState<string[]>([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [deleteRequest, setDeleteRequest] = useState(false);
  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");

  // Bumped after a review/delete to re-run the fetch effect. Calling a loader
  // function from the effect body instead setStates synchronously on mount.
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    let current = true;
    adminApi
      .listModelSubmissions(filterStatus === "all" ? undefined : filterStatus)
      .then((data) => {
        if (current) {
          setSubmissions(data);
          setLoadError("");
        }
      })
      .catch(() => {
        if (current)
          setLoadError("We could not load submissions. Please try again.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    // A fast filter switch can land two responses out of order otherwise.
    return () => {
      current = false;
    };
  }, [filterStatus, reloadKey]);

  const openInspector = async (sub: ModelSubmission) => {
    const request = ++inspectorRequest.current;
    setSelectedSub(sub);
    setAuditLogs([]);
    setExtrasError("");
    setReviewNotes(sub.admin_notes || "");
    setEditedTasks(sub.supported_tasks || []);
    setActionSuccess("");
    setActionError("");
    setLoadingExtras(true);

    try {
      const auditRes = await adminApi.getModelAuditTrail(sub.uuid);
      if (request === inspectorRequest.current) setAuditLogs(auditRes);
    } catch {
      if (request === inspectorRequest.current)
        setExtrasError(
          "Review history could not be loaded. Reopen this submission to try again.",
        );
    } finally {
      if (request === inspectorRequest.current) setLoadingExtras(false);
    }
  };

  const handleReview = async (
    targetStatus:
      "approved" | "rejected" | "deletion_approved" | "deletion_rejected",
  ) => {
    if (!selectedSub || actionLoading) return;
    if (targetStatus === "approved" && editedTasks.length === 0) {
      setActionError(
        "Select at least one supported task before approving this model.",
      );
      return;
    }
    setActionLoading(true);
    setActionSuccess("");
    setActionError("");

    try {
      const updated = await adminApi.reviewModelSubmission(
        selectedSub.uuid,
        targetStatus,
        reviewNotes.trim() || undefined,
        editedTasks.length > 0 ? editedTasks : undefined,
      );
      setSelectedSub(updated);
      const msg =
        targetStatus === "deletion_approved"
          ? "Model deletion approved and model removed!"
          : targetStatus === "deletion_rejected"
            ? "Model deletion request rejected; model kept active."
            : `Model successfully ${targetStatus}!`;
      setActionSuccess(msg);
      reload();
      const freshAudit = await adminApi
        .getModelAuditTrail(selectedSub.uuid)
        .catch(() => []);
      setAuditLogs(freshAudit);
    } catch (err: unknown) {
      setActionError(
        errorMessage(err, `Failed to update status to ${targetStatus}`),
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (uuid: string) => {
    if (actionLoading) return;
    setActionError("");
    setActionLoading(true);
    try {
      await adminApi.deleteModelSubmission(uuid);
      setSelectedSub(null);
      setDeleteRequest(false);
      reload();
    } catch (err: unknown) {
      setActionError(errorMessage(err, "Failed to delete submission"));
    } finally {
      setActionLoading(false);
    }
  };

  const filteredList = submissions.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.paper_title &&
        s.paper_title.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (s.submitted_by_username &&
        s.submitted_by_username
          .toLowerCase()
          .includes(searchQuery.toLowerCase())),
  );

  return (
    <AdminLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        {loadError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {loadError}
            <button type="button" onClick={reload} className="ml-3 underline">
              Try again
            </button>
          </div>
        )}
        {/* Header */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Model Approval Portal
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Review user-submitted model proposals, edit requests, and deletion
              requests.
            </p>
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0 flex-wrap">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                aria-pressed={filterStatus === tab.id}
                onClick={() => {
                  if (filterStatus !== tab.id) {
                    setLoading(true);
                    setFilterStatus(tab.id);
                  }
                }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                  filterStatus === tab.id
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            aria-label="Search submissions"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by model name, paper title, or submitter..."
            className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 shadow-sm"
          />
        </div>

        {/* List */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          {loadError ? null : loading ? (
            <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <svg
                className="animate-spin h-5 w-5 text-indigo-500"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Loading model submissions...
            </div>
          ) : filteredList.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No model submissions found matching your filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredList.map((sub) => (
                <div
                  key={sub.uuid}
                  className="p-5 hover:bg-slate-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {sub.name}
                      </h3>
                      {sub.paper_title && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {sub.paper_title}
                        </span>
                      )}
                      {sub.approval_status === "pending" && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200/80 flex items-center gap-1">
                          <Clock3 className="h-3 w-3" /> Pending Review
                        </span>
                      )}
                      {sub.approval_status === "approved" && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Approved
                        </span>
                      )}
                      {sub.approval_status === "rejected" && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80 flex items-center gap-1">
                          <XCircle className="h-3 w-3" /> Rejected
                        </span>
                      )}
                      {sub.approval_status === "deletion_requested" && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3 text-amber-600" />{" "}
                          Deletion Requested
                        </span>
                      )}
                    </div>
                    {sub.description && (
                      <p className="text-xs text-slate-600 line-clamp-1">
                        {sub.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-medium pt-1">
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" />{" "}
                        {sub.submitted_by_username || "Anonymous"}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />{" "}
                        {sub.created_at
                          ? new Date(sub.created_at).toLocaleDateString()
                          : ""}
                      </span>
                      {sub.file && (
                        <>
                          <span>•</span>
                          <span className="font-mono text-slate-500">
                            File: {sub.file.original_filename}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => openInspector(sub)}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-1.5 shrink-0 self-start md:self-center"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect Proposal
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* INSPECTOR MODAL */}
      {selectedSub && (
        <AdminDialog
          title={`Review ${selectedSub.name}`}
          onClose={closeInspector}
          busy={actionLoading}
          className="max-w-3xl"
        >
          <div className="bg-white w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="bg-[#0c1730] text-white p-6 flex justify-between items-start shrink-0">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl font-black text-white">
                    {selectedSub.name}
                  </h2>
                  {selectedSub.paper_title && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-400 text-white">
                      {selectedSub.paper_title}
                    </span>
                  )}
                  {selectedSub.approval_status === "deletion_requested" && (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> Deletion Request
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Submitted by{" "}
                  <strong className="text-white">
                    {selectedSub.submitted_by_username}
                  </strong>{" "}
                  on{" "}
                  {selectedSub.created_at
                    ? new Date(selectedSub.created_at).toLocaleString()
                    : ""}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close review"
                disabled={actionLoading}
                onClick={closeInspector}
                className="p-1.5 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-all"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {extrasError && (
              <p
                role="alert"
                className="border-b border-amber-200 bg-amber-50 p-4 text-xs text-amber-800"
              >
                {extrasError}
              </p>
            )}
            {loadingExtras && (
              <p role="status" className="px-6 pt-4 text-xs text-slate-500">
                Loading review checks and history…
              </p>
            )}
            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              <EvaluationPanel key={selectedSub.uuid} submission={selectedSub} />
              {/* DELETION REQUEST NOTICE */}
              {selectedSub.approval_status === "deletion_requested" && (
                <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-amber-900">
                  <div className="flex items-center gap-2 font-bold text-xs">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    Model Deletion Requested by User
                  </div>
                  <p className="text-[11px] text-amber-800 mt-1 leading-relaxed">
                    The author has raised a deletion request for this model.
                    Approving deletion will permanently remove the model from
                    the catalog and leaderboard. Rejecting will keep the model
                    active and published.
                  </p>
                </div>
              )}

              {/* ATTACHED FILE METADATA */}
              {selectedSub.file && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-bold text-slate-800 flex items-center gap-2 text-xs">
                      <FileText className="h-4 w-4 text-indigo-500" />
                      Uploaded Model File
                    </h4>
                    <a
                      href={fileApi.getDownloadUrl(selectedSub.file.uuid)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] rounded-lg shadow-sm inline-flex items-center gap-1.5 transition-all"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Model
                    </a>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                    <div>
                      <span className="text-slate-400 block font-semibold uppercase tracking-wider text-[9px]">
                        Filename
                      </span>
                      <span className="font-bold text-slate-800 truncate block">
                        {selectedSub.file.original_filename}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-semibold uppercase tracking-wider text-[9px]">
                        File Size
                      </span>
                      <span className="font-bold text-slate-800">
                        {(
                          selectedSub.file.file_size_bytes /
                          (1024 * 1024)
                        ).toFixed(2)}{" "}
                        MB
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-semibold uppercase tracking-wider text-[9px]">
                        Storage Status
                      </span>
                      <span className="font-bold capitalize text-indigo-600">
                        {selectedSub.file.status}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block font-semibold uppercase tracking-wider text-[9px]">
                        SHA-256
                      </span>
                      <span className="font-mono text-slate-700 truncate block">
                        {selectedSub.file.checksum_sha256.slice(0, 12)}...
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* MODEL METADATA GRID */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <h4 className="font-bold text-slate-800 text-xs">
                  Model Metadata
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[11px]">
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      Publication Year
                    </span>
                    <span className="font-semibold text-slate-800">
                      {selectedSub.publication_year || "N/A"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      Authors
                    </span>
                    <span className="font-semibold text-slate-800">
                      {selectedSub.authors?.join(", ") || "N/A"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      Tags
                    </span>
                    <span className="font-semibold text-slate-800">
                      {selectedSub.tags?.join(", ") || "N/A"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      Supported Tasks
                    </span>
                    <span className="font-semibold text-slate-800">
                      {selectedSub.supported_tasks?.map(taskLabel).join(", ") ||
                        "N/A"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      Paper URL
                    </span>
                    {selectedSub.paper_url ? (
                      <a
                        href={selectedSub.paper_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-600 underline font-semibold flex items-center gap-1"
                      >
                        Link <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      "N/A"
                    )}
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      Code / GitHub
                    </span>
                    {selectedSub.github_url ? (
                      <a
                        href={selectedSub.github_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-600 underline font-semibold flex items-center gap-1"
                      >
                        Link <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      "N/A"
                    )}
                  </div>
                </div>

                {selectedSub.description && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase mb-1">
                      Description
                    </span>
                    <p className="text-[11px] text-slate-700 leading-relaxed">
                      {selectedSub.description}
                    </p>
                  </div>
                )}
              </div>

              {/* AUDIT LOG TRAIL */}
              {loadingExtras ? (
                <div className="text-center text-xs text-slate-400 py-4">
                  Loading audit trail...
                </div>
              ) : (
                auditLogs.length > 0 && (
                  <div className="border-t border-slate-200 pt-4">
                    <h4 className="font-bold text-slate-800 text-xs mb-2 flex items-center gap-2">
                      <History className="h-4 w-4 text-slate-400" /> Audit Trail
                      History
                    </h4>
                    <div className="space-y-1.5">
                      {auditLogs.map((log) => (
                        <div
                          key={log.uuid}
                          className="bg-slate-50 p-2.5 rounded-xl flex items-center justify-between text-[11px]"
                        >
                          <div>
                            <span className="font-bold uppercase text-[9px] bg-slate-200 px-1.5 py-0.5 rounded text-slate-700 mr-2">
                              {log.action}
                            </span>
                            <span className="text-slate-600">
                              By{" "}
                              <strong>
                                {log.performed_by_username || "System"}
                              </strong>
                            </span>
                            {log.notes && (
                              <span className="text-slate-400 block text-[10px] mt-0.5">
                                Note: {log.notes}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-400">
                            {new Date(log.created_at).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              )}

              {/* ACTION FEEDBACK */}
              {actionError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                  {actionError}
                </div>
              )}
              {actionSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700">
                  {actionSuccess}
                </div>
              )}

              {/* REVIEW ACTION SECTION */}
              <div className="pt-4 border-t border-slate-200 space-y-4">
                {/* Task Editor (Only for standard proposals) */}
                {selectedSub.approval_status !== "deletion_requested" && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                      Supported Tasks{" "}
                      <span className="font-normal normal-case text-slate-400 ml-1">
                        (admin can override)
                      </span>
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {taskConfigs.map((task) => {
                        const checked = editedTasks.includes(task.name);
                        return (
                          <button
                            key={task.name}
                            type="button"
                            onClick={() => {
                              setEditedTasks((prev) =>
                                prev.includes(task.name)
                                  ? prev.filter((t) => t !== task.name)
                                  : [...prev, task.name],
                              );
                            }}
                            className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-[11px] font-bold transition-all ${
                              checked
                                ? "bg-indigo-600 border-indigo-600 text-white"
                                : "bg-slate-50 border-slate-200 text-slate-600 hover:border-indigo-300 hover:bg-indigo-50"
                            }`}
                          >
                            <span
                              className={`h-3.5 w-3.5 rounded border-2 flex items-center justify-center shrink-0 ${
                                checked
                                  ? "bg-white border-white"
                                  : "border-slate-300"
                              }`}
                            >
                              {checked && (
                                <svg
                                  className="h-2 w-2 text-indigo-600"
                                  viewBox="0 0 10 10"
                                  fill="none"
                                >
                                  <path
                                    d="M1.5 5L4 7.5L8.5 2.5"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </span>
                            {taskLabel(task.name)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Admin Review Notes / Rejection Reason
                  </label>
                  <textarea
                    rows={2}
                    aria-label="Review notes"
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Optional review note or feedback for submitter..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {selectedSub.approval_status === "deletion_requested" ? (
                  <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                    <button
                      onClick={() => handleReview("deletion_rejected")}
                      disabled={actionLoading}
                      className="py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <ShieldAlert className="h-4 w-4" />
                      Reject Deletion (Keep Active)
                    </button>
                    <button
                      onClick={() => handleReview("deletion_approved")}
                      disabled={actionLoading}
                      className="py-3 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Approve Deletion (Remove Model)
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-3 sm:gap-3">
                    <button
                      onClick={() => handleReview("rejected")}
                      disabled={actionLoading}
                      className="py-3 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <ShieldAlert className="h-4 w-4" />
                      Reject
                    </button>

                    <button
                      onClick={() => {
                        setActionError("");
                        setDeleteRequest(true);
                      }}
                      disabled={actionLoading}
                      className="py-3 bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-700 font-bold text-xs rounded-xl border border-slate-200 hover:border-rose-200 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete Request
                    </button>

                    <button
                      onClick={() => handleReview("approved")}
                      disabled={actionLoading}
                      className="py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Approve Model
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </AdminDialog>
      )}
      {deleteRequest && selectedSub && (
        <ConfirmAction
          title="Delete submission request?"
          busy={actionLoading}
          error={actionError}
          onClose={() => setDeleteRequest(false)}
          onConfirm={() => handleDelete(selectedSub.uuid)}
        >
          <p>
            This deletes the submission request for{" "}
            <strong className="text-slate-700">{selectedSub.name}</strong> and
            its review history. This action cannot be undone.
          </p>
        </ConfirmAction>
      )}
    </AdminLayout>
  );
}

export default function AdminModelRequestsPage() {
  return (
    <Suspense fallback={<PageLoading label="Loading model review queue" />}>
      <ModelRequestsContent />
    </Suspense>
  );
}
