"use client";

import React, { useEffect, useRef, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import AdminDialog, { ConfirmAction } from "@/components/Dialog";
import {
  adminApi,
  fileApi,
  DatasetSubmission,
  DuplicateWarning,
  AuditLogEntry,
} from "@/services/api";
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

export default function AdminDatasetRequestsPage() {
  const [submissions, setSubmissions] = useState<DatasetSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [extrasError, setExtrasError] = useState("");
  const inspectorRequest = useRef(0);
  const closeInspector = () => {
    inspectorRequest.current++;
    setSelectedSub(null);
  };
  const [filterStatus, setFilterStatus] = useState<string>("pending");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Inspector modal state
  const [selectedSub, setSelectedSub] = useState<DatasetSubmission | null>(
    null,
  );
  const [duplicates, setDuplicates] = useState<DuplicateWarning[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loadingExtras, setLoadingExtras] = useState(false);

  // Review action state
  const [reviewNotes, setReviewNotes] = useState("");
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
      .listSubmissions(filterStatus === "all" ? undefined : filterStatus)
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

  const openInspector = async (sub: DatasetSubmission) => {
    const request = ++inspectorRequest.current;
    setSelectedSub(sub);
    setAuditLogs([]);
    setExtrasError("");
    setReviewNotes(sub.admin_notes || "");
    setActionSuccess("");
    setActionError("");

    setDuplicates([]);
    setLoadingExtras(true);
    try {
      const [dupRes, auditRes] = await Promise.all([
        adminApi.checkDuplicates(sub.uuid),
        adminApi.getAuditTrail(sub.uuid),
      ]);
      if (request !== inspectorRequest.current) return;
      setDuplicates(dupRes);
      setAuditLogs(auditRes);
    } catch {
      if (request === inspectorRequest.current)
        setExtrasError(
          "Duplicate checks and history could not be loaded. Reopen this submission to try again.",
        );
    } finally {
      if (request === inspectorRequest.current) setLoadingExtras(false);
    }
  };

  const handleReview = async (targetStatus: "approved" | "rejected") => {
    if (!selectedSub) return;
    setActionLoading(true);
    setActionSuccess("");
    setActionError("");

    try {
      const updated = await adminApi.reviewSubmission(
        selectedSub.uuid,
        targetStatus,
        reviewNotes.trim() || undefined,
      );
      setSelectedSub(updated);
      setActionSuccess(`Dataset successfully ${targetStatus}!`);
      reload();
      // Reload audit logs
      const freshAudit = await adminApi
        .getAuditTrail(selectedSub.uuid)
        .catch(() => []);
      setAuditLogs(freshAudit);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : `Failed to set status to ${targetStatus}`,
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
      await adminApi.deleteDatasetSubmission(uuid);
      setSelectedSub(null);
      setDeleteRequest(false);
      reload();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete submission",
      );
    } finally {
      setActionLoading(false);
    }
  };

  const filteredList = submissions.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.domain.toLowerCase().includes(searchQuery.toLowerCase()) ||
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
              Dataset Approval Portal
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Review user dataset submissions, inspect duplicate warnings, and
              publish approved datasets to the catalogue.
            </p>
          </div>

          {/* Status Tabs */}
          <div className="flex items-center flex-wrap gap-1.5 bg-slate-100 p-1 rounded-xl">
            {["pending", "approved", "rejected", "all"].map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={filterStatus === st}
                onClick={() => {
                  if (filterStatus !== st) {
                    setLoading(true);
                    setLoadError("");
                    setFilterStatus(st);
                  }
                }}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg capitalize transition-all ${
                  filterStatus === st
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {st}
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
            placeholder="Search proposals by dataset name, domain, or submitter..."
            className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-500 shadow-sm"
          />
        </div>

        {/* List Table */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          {loadError ? null : loading ? (
            <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <svg
                className="animate-spin h-5 w-5 text-amber-500"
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
              Loading submissions...
            </div>
          ) : filteredList.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No dataset submissions found matching your filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredList.map((sub) => (
                <div
                  key={sub.uuid}
                  className="p-5 hover:bg-slate-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {sub.name}
                      </h3>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                        {sub.domain}
                      </span>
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
                <div className="flex items-center gap-2.5">
                  <h2 className="text-xl font-black text-white">
                    {selectedSub.name}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-[#0c1730]">
                    {selectedSub.domain}
                  </span>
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
              {/* DUPLICATE WARNING BANNER */}
              {duplicates.length > 0 && (
                <div className="bg-amber-50 border border-amber-300/80 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-amber-900 text-xs">
                    <AlertTriangle className="h-4.5 w-4.5 text-amber-600 shrink-0" />
                    ⚠️ Potential Duplicate Detected ({duplicates.length} flags)
                  </div>
                  <div className="space-y-1 text-[11px] text-amber-800">
                    {duplicates.map((d, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="font-bold uppercase tracking-wider text-[10px] bg-amber-200/60 px-1.5 py-0.5 rounded text-amber-900">
                          {d.match_type}
                        </span>
                        <span>{d.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ATTACHED FILE METADATA */}
              {selectedSub.file && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-bold text-slate-800 flex items-center gap-2 text-xs">
                      <FileText className="h-4 w-4 text-amber-500" />
                      Uploaded File Storage & Verification
                    </h4>
                    <a
                      href={fileApi.getDownloadUrl(selectedSub.file.uuid)}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-[#0c1730] font-bold text-[11px] rounded-lg shadow-sm inline-flex items-center gap-1.5 transition-all"
                    >
                      <Download className="h-3.5 w-3.5" /> Download File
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
                      <span className="font-bold capitalize text-amber-600">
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

              {/* RESEARCH METADATA GRID */}
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
                <h4 className="font-bold text-slate-800 text-xs">
                  Academic & Research Metadata
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[11px]">
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      License
                    </span>
                    <span className="font-semibold text-slate-800">
                      {selectedSub.license || "N/A"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      DOI
                    </span>
                    <span className="font-semibold text-slate-800">
                      {selectedSub.doi || "N/A"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      Pub Year
                    </span>
                    <span className="font-semibold text-slate-800">
                      {selectedSub.publication_year || "N/A"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      Homepage
                    </span>
                    {selectedSub.homepage ? (
                      <a
                        href={selectedSub.homepage}
                        target="_blank"
                        rel="noreferrer"
                        className="text-amber-600 underline font-semibold flex items-center gap-1"
                      >
                        Link <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      "N/A"
                    )}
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
                        className="text-amber-600 underline font-semibold flex items-center gap-1"
                      >
                        Link <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      "N/A"
                    )}
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase">
                      Authors
                    </span>
                    <span className="font-semibold text-slate-800">
                      {selectedSub.authors?.join(", ") || "N/A"}
                    </span>
                  </div>
                </div>

                {selectedSub.citation && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-slate-400 block font-semibold text-[9px] uppercase mb-1">
                      Citation / BibTeX
                    </span>
                    <pre className="bg-slate-50 p-2.5 rounded-xl font-mono text-[10px] text-slate-700 whitespace-pre-wrap">
                      {selectedSub.citation}
                    </pre>
                  </div>
                )}
              </div>

              {/* RICH GUIDE CONTENT PREVIEW */}
              {selectedSub.content && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <h4 className="font-bold text-slate-800 text-xs mb-2">
                    Guide Documentation Preview
                  </h4>
                  <div
                    className="rich-content bg-white border border-slate-200 rounded-xl p-4 max-h-80 overflow-y-auto"
                    dangerouslySetInnerHTML={{ __html: selectedSub.content }}
                  />
                </div>
              )}

              {/* AUDIT LOG TRAIL */}
              {auditLogs.length > 0 && (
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
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Admin Review Notes / Rejection Reason
                </label>
                <textarea
                  rows={2}
                  aria-label="Review notes"
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Optional review note or feedback for submitter..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-900 focus:outline-none focus:border-amber-500"
                />

                <div className="grid gap-2 sm:grid-cols-3 sm:gap-3 pt-2">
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
                    className="py-3 bg-amber-500 hover:bg-amber-400 text-[#0c1730] font-bold text-xs rounded-xl shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Approve & Publish
                  </button>
                </div>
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
