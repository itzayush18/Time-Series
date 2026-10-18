"use client";

import React, { useEffect, useState, useMemo } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import AdminDialog from "@/components/Dialog";
import {
  BookOpen,
  Plus,
  Trash2,
  X,
  Loader2,
  CheckCircle,
  AlertCircle,
  Star,
  Edit2,
  Link,
  ExternalLink,
  ShieldAlert,
  Search,
  GitBranch,
} from "lucide-react";
import { contentApi, adminApi, ResearchPaper } from "@/services/api";
import { canonicalTaskName } from "@/lib/tasks";
import { RESEARCH_AREAS } from "@/lib/paper-tasks";

interface ModalProps {
  paper?: ResearchPaper;
  /** The five supported research task areas. */
  categories: string[];
  onClose: () => void;
  onSaved: (paper: ResearchPaper) => void;
}

function PaperFormModal({ paper, categories, onClose, onSaved }: ModalProps) {
  const [title, setTitle] = useState(paper?.title || "");
  const [url, setUrl] = useState(paper?.url || "");
  const [code, setCode] = useState(paper?.code || "");
  const [venue, setVenue] = useState(paper?.venue || "");
  const [category, setCategory] = useState(
    paper
      ? (RESEARCH_AREAS.find(
          (area) => area.name === canonicalTaskName(paper.category),
        )?.title ?? "")
      : categories[0],
  );
  const [starred, setStarred] = useState(paper?.starred || false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isEdit = !!paper;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !url.trim()) {
      setError("Title and URL fields are required.");
      return;
    }

    setLoading(true);
    setError("");

    const payload = {
      title: title.trim(),
      url: url.trim(),
      code: code.trim() || undefined,
      venue: venue.trim() || undefined,
      category,
      starred,
    };

    try {
      let savedPaper: ResearchPaper;
      if (isEdit && paper) {
        savedPaper = await adminApi.updatePaper(paper.id, payload);
      } else {
        savedPaper = await adminApi.createPaper(payload);
      }
      onSaved(savedPaper);
      onClose();
    } catch (err) {
      console.error(err);
      setError("Failed to save research paper. Check your network and inputs.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminDialog
      title={isEdit ? "Edit research paper" : "Add research paper"}
      onClose={onClose}
      busy={loading}
      className="max-w-lg"
    >
      <div className="p-5 sm:p-7">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-bold text-slate-900">
            {isEdit ? "Edit Research Paper" : "Add Research Paper"}
          </h2>
          <button
            type="button"
            aria-label="Close dialog"
            disabled={loading}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5 mb-4">
            <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
            <p className="text-xs text-red-600">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
              Paper Title *
            </label>
            <textarea
              aria-label="Paper Title *"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., MSTN: A Lightweight and Fast Model for General Time-Series Analysis"
              rows={2}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all resize-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
                Venue / Conference
              </label>
              <input
                aria-label="Venue / Conference"
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., KDD 2026, ICLR 2025"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
                Research Area *
              </label>
              <select
                aria-label="Research Area *"
                value={category}
                required
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all cursor-pointer"
              >
                <option value="" disabled>
                  Choose a research task
                </option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
              PDF URL (Paper Link) *
            </label>
            <input
              aria-label="PDF URL (Paper Link) *"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://arxiv.org/pdf/..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
              GitHub Code URL (Optional)
            </label>
            <input
              aria-label="GitHub Code URL (Optional)"
              type="url"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="starred"
              checked={starred}
              onChange={(e) => setStarred(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
            />
            <label
              htmlFor="starred"
              className="text-xs font-semibold text-slate-600 cursor-pointer select-none"
            >
              Mark as Key Paper (Starred / Pinned)
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1 px-4 py-2 bg-amber-600 text-white hover:bg-amber-500 font-bold text-xs rounded-lg shadow transition-all disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Paper"
              )}
            </button>
          </div>
        </form>
      </div>
    </AdminDialog>
  );
}

export default function AdminPapersPage() {
  const [papers, setPapers] = useState<ResearchPaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Modals state
  const [showModal, setShowModal] = useState(false);
  const [editingPaper, setEditingPaper] = useState<ResearchPaper | undefined>(
    undefined,
  );
  const [deleteConfirm, setDeleteConfirm] = useState<ResearchPaper | null>(
    null,
  );

  // Status feedback
  const [actionSuccess, setActionSuccess] = useState("");
  const [actionError, setActionError] = useState("");

  // Bumped by save/delete to re-run the fetch effect. Calling a loader function
  // from inside the effect instead would setState synchronously on mount.
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    contentApi
      .listPapers()
      .then(setPapers)
      .catch(() => setError("Failed to load research papers."))
      .finally(() => setLoading(false));
  }, [reloadKey]);

  const handleSaved = (saved: ResearchPaper) => {
    setActionSuccess(
      `Paper "${saved.title.substring(0, 30)}..." successfully saved!`,
    );
    setTimeout(() => setActionSuccess(""), 4000);
    reload();
  };

  const handleDelete = async (paper: ResearchPaper) => {
    setDeleteConfirm(null);
    try {
      await adminApi.deletePaper(paper.id);
      setActionSuccess(`Paper "${paper.title.substring(0, 30)}..." deleted!`);
      setTimeout(() => setActionSuccess(""), 4000);
      reload();
    } catch {
      setActionError("Failed to delete paper.");
      setTimeout(() => setActionError(""), 4000);
    }
  };

  const categories = RESEARCH_AREAS.map((area) => area.title);

  const filteredPapers = useMemo(() => {
    if (!search.trim()) return papers;
    const q = search.toLowerCase();
    return papers.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.venue && p.venue.toLowerCase().includes(q)) ||
        p.category.toLowerCase().includes(q),
    );
  }, [papers, search]);

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-amber-500" />
              <span>Research Papers Database</span>
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Add, edit, or delete research papers indexed on the public
              website.
            </p>
          </div>
          <button
            onClick={() => {
              setEditingPaper(undefined);
              setShowModal(true);
            }}
            className="flex items-center gap-1.5 bg-amber-600 text-white hover:bg-amber-500 font-bold text-xs px-3.5 py-2 rounded-lg shadow-sm transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Add Paper</span>
          </button>
        </div>

        {/* Notifications */}
        {actionSuccess && (
          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm text-emerald-700 animate-fade-in">
            <CheckCircle className="h-4 w-4 shrink-0 text-emerald-500" />
            <p className="font-semibold">{actionSuccess}</p>
          </div>
        )}
        {actionError && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700 animate-fade-in">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
            <p className="font-semibold">{actionError}</p>
          </div>
        )}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Search */}
        <div className="max-w-md">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-4 w-4 text-slate-400" />
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search papers by title, venue, or area..."
              className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all shadow-sm"
            />
          </div>
        </div>

        {/* Loading / Content */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 text-amber-500 animate-spin" />
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100">
                <thead className="bg-slate-50/50">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Title
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wider w-40">
                      Venue
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wider w-56">
                      Category
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-bold text-slate-400 uppercase tracking-wider w-36">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredPapers.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-10 text-center text-sm text-slate-400"
                      >
                        No papers found matching your query.
                      </td>
                    </tr>
                  ) : (
                    filteredPapers.map((paper: ResearchPaper) => (
                      <tr
                        key={paper.id}
                        className="hover:bg-slate-50/50 transition-colors"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-start gap-2 max-w-xl">
                            {paper.starred && (
                              <Star className="h-4 w-4 fill-amber-400 text-amber-400 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <p className="text-sm font-bold text-slate-900 leading-snug">
                                {paper.title}
                              </p>
                              <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400">
                                {paper.url && (
                                  <a
                                    href={paper.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-0.5 hover:text-amber-600"
                                  >
                                    <Link className="h-3 w-3" />
                                    <span>Paper</span>
                                    <ExternalLink className="h-2 w-2 opacity-50" />
                                  </a>
                                )}
                                {paper.code && (
                                  <a
                                    href={paper.code}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-0.5 hover:text-emerald-600"
                                  >
                                    <GitBranch className="h-3 w-3" />
                                    <span>Code</span>
                                    <ExternalLink className="h-2 w-2 opacity-50" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="text-xs text-slate-500 font-semibold">
                            {paper.venue || "N/A"}
                          </span>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold bg-[#0c1730]/5 text-[#0c1730]">
                            {paper.category}
                          </span>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-right text-xs">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setEditingPaper(paper);
                                setShowModal(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"
                              title="Edit Paper"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => setDeleteConfirm(paper)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all"
                              title="Delete Paper"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Create/Edit Modal */}
        {showModal && (
          <PaperFormModal
            paper={editingPaper}
            categories={categories}
            onClose={() => {
              setShowModal(false);
              setEditingPaper(undefined);
            }}
            onSaved={handleSaved}
          />
        )}

        {/* Delete Confirmation Modal */}
        {deleteConfirm && (
          <AdminDialog
            title="Delete research paper"
            onClose={() => setDeleteConfirm(null)}
            className="max-w-sm"
          >
            <div className="relative bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-6 shadow-xl text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 mb-4">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">
                Delete Research Paper?
              </h3>
              <p className="text-xs text-slate-500 mb-6">
                Are you sure you want to delete{" "}
                <span className="font-semibold text-slate-800">
                  &ldquo;{deleteConfirm.title.substring(0, 60)}...&rdquo;
                </span>
                ? This action cannot be undone.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(deleteConfirm)}
                  className="flex-1 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg shadow transition-all"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </AdminDialog>
        )}
      </div>
    </AdminLayout>
  );
}
