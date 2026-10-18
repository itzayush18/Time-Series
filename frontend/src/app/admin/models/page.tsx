"use client";

import React, { useEffect, useMemo, useState } from "react";
import AdminLayout from "@/components/admin/AdminLayout";
import AdminDialog from "@/components/Dialog";
import {
  Boxes,
  Plus,
  Trash2,
  X,
  Loader2,
  CheckCircle,
  AlertCircle,
  Edit2,
  Link as LinkIcon,
  ExternalLink,
  ShieldAlert,
  Search,
  GitBranch,
  BarChart3,
  Save,
} from "lucide-react";
import {
  adminApi,
  api,
  AdminModel,
  AdminResult,
  DatasetRead,
  ModelWrite,
  ResultWrite,
  errorMessage,
} from "@/services/api";
import { metricNames, taskLabel, taskTheme, useTaskConfigs } from "@/lib/tasks";
import { useStored } from "@/lib/stored";

/** Create/edit a model's metadata. */
function ModelFormModal({
  model,
  onClose,
  onSaved,
}: {
  model?: AdminModel;
  onClose: () => void;
  onSaved: (m: AdminModel) => void;
}) {
  const [name, setName] = useState(model?.name ?? "");
  const [description, setDescription] = useState(model?.description ?? "");
  const [paperTitle, setPaperTitle] = useState(model?.paper_title ?? "");
  const [paperUrl, setPaperUrl] = useState(model?.paper_url ?? "");
  const [githubUrl, setGithubUrl] = useState(model?.github_url ?? "");
  const [year, setYear] = useState(model?.publication_year?.toString() ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isEdit = !!model;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Model name is required.");
      return;
    }
    setLoading(true);
    setError("");
    const payload: ModelWrite = {
      name: name.trim(),
      description: description.trim() || null,
      paper_title: paperTitle.trim() || null,
      paper_url: paperUrl.trim() || null,
      github_url: githubUrl.trim() || null,
      publication_year: year.trim() ? Number(year) : null,
    };
    try {
      const saved =
        isEdit && model
          ? await adminApi.updateModel(model.id, payload)
          : await adminApi.createModel(payload);
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(errorMessage(err, "Failed to save model."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AdminDialog
      title={isEdit ? "Edit model" : "Add model"}
      onClose={onClose}
      busy={loading}
      className="max-w-lg"
    >
      <div className="p-5 sm:p-7">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-bold text-slate-900">
            {isEdit ? "Edit Model" : "Add Model"}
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
                Model Name *
              </label>
              <input
                aria-label="Model Name *"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., TimesNet"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
                Year
              </label>
              <input
                aria-label="Year"
                type="number"
                min={1800}
                max={2200}
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2023"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
              Description
            </label>
            <textarea
              aria-label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="What the model does, shown on its public page."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
              Paper Title
            </label>
            <input
              aria-label="Paper Title"
              type="text"
              value={paperTitle}
              onChange={(e) => setPaperTitle(e.target.value)}
              placeholder="e.g., TimesNet: Temporal 2D-Variation Modeling..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
              Paper URL
            </label>
            <input
              aria-label="Paper URL"
              type="url"
              value={paperUrl}
              onChange={(e) => setPaperUrl(e.target.value)}
              placeholder="https://arxiv.org/abs/..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">
              GitHub URL
            </label>
            <input
              aria-label="GitHub URL"
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
            />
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
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Save className="h-3 w-3" />
              )}
              Save Model
            </button>
          </div>
        </form>
      </div>
    </AdminDialog>
  );
}

const BLANK_ROW = {
  task: "",
  dataset: "",
  metric: "",
  value: "",
  horizon: "",
  lookback: "",
};

/**
 * A model's benchmark results — the rows that decide which tasks it appears under
 * and where it ranks. Task and metric options come from /tasks/config, so a task
 * an admin created is selectable and a metric its task rejects is not offered.
 */
function ResultsModal({
  model,
  datasets,
  onClose,
  onChanged,
}: {
  model: AdminModel;
  datasets: DatasetRead[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const { configs } = useTaskConfigs();
  const [allMetrics, setAllMetrics] = useState<string[]>([]);
  const [rows, setRows] = useState<AdminResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(BLANK_ROW);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    adminApi
      .listModelResults(model.id)
      .then(setRows)
      .catch((e) => setError(errorMessage(e, "Failed to load results.")))
      .finally(() => setLoading(false));
  }, [model.id, reloadKey]);

  // Only needed for a task with no task_metrics rows, which accepts any metric.
  useEffect(() => {
    adminApi
      .listMetrics()
      .then((ms) => setAllMetrics(ms.map((m) => m.name)))
      .catch(() => setAllMetrics([]));
  }, []);

  const selectedConfig = configs.find((c) => c.name === form.task);
  const metricOptions = form.task
    ? metricNames(selectedConfig).length
      ? metricNames(selectedConfig)
      : allMetrics
    : [];

  const resetForm = () => {
    setForm(BLANK_ROW);
    setEditingId(null);
  };

  const startEdit = (r: AdminResult) => {
    setEditingId(r.id);
    setForm({
      task: r.task_name,
      dataset: r.dataset_name,
      metric: r.metric_name,
      value: String(r.value),
      horizon: r.prediction_horizon?.toString() ?? "",
      lookback: r.lookback_window?.toString() ?? "",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.task || !form.dataset || !form.metric || !form.value.trim()) {
      setError("Task, dataset, metric and value are all required.");
      return;
    }
    const payload: ResultWrite = {
      model_name: model.name,
      task_name: form.task,
      dataset_name: form.dataset,
      metric_name: form.metric,
      value: Number(form.value),
      prediction_horizon: form.horizon.trim() ? Number(form.horizon) : null,
      lookback_window: form.lookback.trim() ? Number(form.lookback) : null,
    };
    if (!Number.isFinite(payload.value)) {
      setError("Value must be a finite number.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (editingId !== null) await adminApi.updateResult(editingId, payload);
      else await adminApi.createResult(payload);
      resetForm();
      setReloadKey((k) => k + 1);
      onChanged();
    } catch (err) {
      setError(errorMessage(err, "Failed to save result."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (r: AdminResult) => {
    setError("");
    try {
      await adminApi.deleteResult(r.id);
      if (editingId === r.id) resetForm();
      setReloadKey((k) => k + 1);
      onChanged();
    } catch (err) {
      setError(errorMessage(err, "Failed to delete result."));
    }
  };

  const inputCls =
    "w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all";

  return (
    <AdminDialog
      title={`Results for ${model.name}`}
      onClose={onClose}
      busy={saving}
      className="max-w-3xl"
    >
      <div className="p-5 sm:p-7">
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-amber-500" />
              Benchmark Results — {model.name}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              A model appears under a task because it has a result there. Add or
              move rows to change its task coverage.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            disabled={saving}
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

        {/* Add / edit form — one form, two modes. */}
        <form
          onSubmit={handleSubmit}
          className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-5 space-y-3"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {editingId !== null ? "Editing result" : "Add result"}
          </p>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <select
              value={form.task}
              onChange={(e) =>
                setForm((f) => ({ ...f, task: e.target.value, metric: "" }))
              }
              className={`${inputCls} cursor-pointer`}
            >
              <option value="">Task…</option>
              {configs.map((c) => (
                <option key={c.name} value={c.name}>
                  {taskLabel(c.name)}
                </option>
              ))}
            </select>
            <select
              value={form.dataset}
              onChange={(e) =>
                setForm((f) => ({ ...f, dataset: e.target.value }))
              }
              className={`${inputCls} cursor-pointer`}
            >
              <option value="">Dataset…</option>
              {datasets.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={form.metric}
              onChange={(e) =>
                setForm((f) => ({ ...f, metric: e.target.value }))
              }
              disabled={!form.task}
              className={`${inputCls} cursor-pointer disabled:opacity-50`}
            >
              <option value="">
                {form.task ? "Metric…" : "Pick a task first"}
              </option>
              {metricOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              step="any"
              value={form.value}
              onChange={(e) =>
                setForm((f) => ({ ...f, value: e.target.value }))
              }
              placeholder="Value *"
              className={inputCls}
            />
            <input
              type="number"
              min={0}
              value={form.horizon}
              onChange={(e) =>
                setForm((f) => ({ ...f, horizon: e.target.value }))
              }
              placeholder="Horizon (opt.)"
              className={inputCls}
            />
            <input
              type="number"
              min={0}
              value={form.lookback}
              onChange={(e) =>
                setForm((f) => ({ ...f, lookback: e.target.value }))
              }
              placeholder="Lookback (opt.)"
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2">
            {editingId !== null && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-bold text-slate-600 hover:bg-white transition-all"
              >
                Cancel edit
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-amber-600 text-white hover:bg-amber-500 font-bold text-xs rounded-lg shadow-sm transition-all disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Plus className="h-3 w-3" />
              )}
              {editingId !== null ? "Save changes" : "Add result"}
            </button>
          </div>
        </form>

        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 text-amber-500 animate-spin" />
          </div>
        ) : rows.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-8">
            No results yet — this model shows up on no leaderboard until it has
            one.
          </p>
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="min-w-full divide-y divide-slate-100 text-xs">
              <thead className="bg-slate-50/70">
                <tr>
                  <th className="px-3 py-2 text-left font-bold text-slate-400 uppercase tracking-wider">
                    Task
                  </th>
                  <th className="px-3 py-2 text-left font-bold text-slate-400 uppercase tracking-wider">
                    Dataset
                  </th>
                  <th className="px-3 py-2 text-left font-bold text-slate-400 uppercase tracking-wider">
                    Metric
                  </th>
                  <th className="px-3 py-2 text-right font-bold text-slate-400 uppercase tracking-wider">
                    Value
                  </th>
                  <th className="px-3 py-2 text-right font-bold text-slate-400 uppercase tracking-wider">
                    Horizon
                  </th>
                  <th className="px-3 py-2 text-right font-bold text-slate-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className={
                      editingId === r.id
                        ? "bg-amber-50/60"
                        : "hover:bg-slate-50/50 transition-colors"
                    }
                  >
                    <td className="px-3 py-2">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${taskTheme(r.task_name).pill}`}
                      >
                        {taskLabel(r.task_name)}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-semibold text-slate-700">
                      {r.dataset_name}
                    </td>
                    <td className="px-3 py-2 text-slate-500">
                      {r.metric_name}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-900">
                      {r.value}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-400">
                      {r.prediction_horizon ?? "—"}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => startEdit(r)}
                          title="Edit result"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(r)}
                          title="Delete result"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminDialog>
  );
}

export default function AdminModelsPage() {
  const [models, setModels] = useState<AdminModel[]>([]);
  const [datasets, setDatasets] = useState<DatasetRead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const role = useStored("admin_role") ?? "";

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AdminModel | undefined>(undefined);
  const [resultsFor, setResultsFor] = useState<AdminModel | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<AdminModel | null>(null);
  const [actionSuccess, setActionSuccess] = useState("");

  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    adminApi
      .listModels()
      .then((models) => {
        setModels(models);
        setError("");
      })
      .catch((e) => setError(errorMessage(e, "Failed to load models.")))
      .finally(() => setLoading(false));
  }, [reloadKey]);

  // Public list = approved and published, which is exactly the set a result may
  // point at, so it doubles as the dataset picker.
  useEffect(() => {
    api
      .getDatasets()
      .then(setDatasets)
      .catch(() => setDatasets([]));
  }, []);

  const flash = (msg: string) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(""), 4000);
  };

  const handleDelete = async (model: AdminModel) => {
    setDeleteConfirm(null);
    try {
      await adminApi.deleteModel(model.id);
      flash(`Model "${model.name}" deleted.`);
      reload();
    } catch (e) {
      setError(errorMessage(e, "Failed to delete model."));
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.paper_title ?? "").toLowerCase().includes(q) ||
        m.tasks.some((t) => taskLabel(t).toLowerCase().includes(q)),
    );
  }, [models, search]);

  const totalResults = models.reduce((n, m) => n + m.result_count, 0);

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <Boxes className="h-6 w-6 text-amber-500" />
              <span>Models</span>
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {loading
                ? "Loading…"
                : `${models.length} registered model${models.length === 1 ? "" : "s"}, ${totalResults} benchmark result${totalResults === 1 ? "" : "s"}.`}{" "}
              Edit metadata, or manage the results that place a model on a
              leaderboard.
            </p>
          </div>
          <button
            onClick={() => {
              setEditing(undefined);
              setShowForm(true);
            }}
            className="flex items-center gap-1.5 bg-amber-600 text-white hover:bg-amber-500 font-bold text-xs px-3.5 py-2 rounded-lg shadow-sm transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Add Model</span>
          </button>
        </div>

        {actionSuccess && (
          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-sm text-emerald-700">
            <CheckCircle className="h-4 w-4 shrink-0 text-emerald-500" />
            <p className="font-semibold">{actionSuccess}</p>
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-500" />
            <p>{error}</p>
          </div>
        )}

        <div className="max-w-md relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-slate-400" />
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search models by name, paper, or task…"
            className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all shadow-sm"
          />
        </div>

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
                      Model
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Tasks
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-bold text-slate-400 uppercase tracking-wider w-28">
                      Results
                    </th>
                    <th className="px-5 py-3 text-right text-xs font-bold text-slate-400 uppercase tracking-wider w-40">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filtered.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-5 py-10 text-center text-sm text-slate-400"
                      >
                        {models.length === 0
                          ? "No models registered yet."
                          : "No models match your search."}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((model) => (
                      <tr
                        key={model.id}
                        className="hover:bg-slate-50/50 transition-colors"
                      >
                        <td className="px-5 py-4">
                          <p className="text-sm font-bold text-slate-900 leading-snug">
                            {model.name}
                            {model.publication_year && (
                              <span className="ml-2 text-[11px] font-semibold text-slate-400">
                                {model.publication_year}
                              </span>
                            )}
                          </p>
                          {model.paper_title && (
                            <p className="text-xs text-slate-500 mt-0.5 max-w-md truncate">
                              {model.paper_title}
                            </p>
                          )}
                          <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400">
                            {model.paper_url && (
                              <a
                                href={model.paper_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-0.5 hover:text-amber-600"
                              >
                                <LinkIcon className="h-3 w-3" />
                                <span>Paper</span>
                                <ExternalLink className="h-2 w-2 opacity-50" />
                              </a>
                            )}
                            {model.github_url && (
                              <a
                                href={model.github_url}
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
                        </td>
                        <td className="px-5 py-4">
                          {model.tasks.length === 0 ? (
                            <span className="text-xs text-slate-400 italic">
                              None — no results yet
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5 max-w-xs">
                              {model.tasks.map((t) => (
                                <span
                                  key={t}
                                  className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${taskTheme(t).pill}`}
                                >
                                  {taskLabel(t)}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          <span className="text-sm font-bold text-slate-700">
                            {model.result_count}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setResultsFor(model)}
                              title="Manage benchmark results"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-all"
                            >
                              <BarChart3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => {
                                setEditing(model);
                                setShowForm(true);
                              }}
                              title="Edit model info"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            {role === "superadmin" && (
                              <button
                                onClick={() => setDeleteConfirm(model)}
                                title="Delete model"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-all"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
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

        {showForm && (
          <ModelFormModal
            model={editing}
            onClose={() => {
              setShowForm(false);
              setEditing(undefined);
            }}
            onSaved={(saved) => {
              flash(`Model "${saved.name}" saved.`);
              reload();
            }}
          />
        )}

        {resultsFor && (
          <ResultsModal
            model={resultsFor}
            datasets={datasets}
            onClose={() => setResultsFor(null)}
            onChanged={reload}
          />
        )}

        {deleteConfirm && (
          <AdminDialog
            title="Delete model"
            onClose={() => setDeleteConfirm(null)}
            className="max-w-sm"
          >
            <div className="relative bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-6 shadow-xl text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600 mb-4">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900 mb-2">
                Delete model?
              </h3>
              <p className="text-xs text-slate-500 mb-6">
                <span className="font-semibold text-slate-800">
                  {deleteConfirm.name}
                </span>{" "}
                and its{" "}
                <span className="font-semibold text-slate-800">
                  {deleteConfirm.result_count}
                </span>{" "}
                benchmark result{deleteConfirm.result_count === 1 ? "" : "s"}{" "}
                will be removed from every leaderboard. This cannot be undone.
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
