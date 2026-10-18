"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import AdminLayout from "@/components/admin/AdminLayout";
import {
  Activity,
  Loader2,
  CheckCircle,
  AlertCircle,
  Save,
} from "lucide-react";
import { adminApi, TaskRead } from "@/services/api";
import { taskLabel, taskSlug, taskTheme } from "@/lib/tasks";

export default function AdminTasksPage() {
  const [tasks, setTasks] = useState<TaskRead[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [statuses, setStatuses] = useState<
    Record<string, "success" | "error" | "idle">
  >({});
  const [error, setError] = useState("");
  const dirty =
    !loading &&
    tasks.some(
      (task) => (drafts[task.name] ?? "") !== (task.description ?? ""),
    );
  useUnsavedChanges(dirty);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    adminApi
      .listTasks()
      .then((data) => {
        setError("");
        setTasks(data);
        const init: Record<string, string> = {};
        data.forEach((t) => {
          init[t.name] = t.description || "";
        });
        setDrafts(init);
      })
      .catch(() => setError("Failed to load tasks."))
      .finally(() => setLoading(false));
  }, [revision]);

  const handleSave = async (taskName: string) => {
    if (saving[taskName]) return;
    setSaving((s) => ({ ...s, [taskName]: true }));
    setStatuses((s) => ({ ...s, [taskName]: "idle" }));
    try {
      const result = await adminApi.updateTask(taskName, drafts[taskName]);
      setTasks((t) =>
        t.map((item) => (item.name === taskName ? result : item)),
      );
      setDrafts((d) => ({ ...d, [taskName]: result.description ?? "" }));
      setStatuses((s) => ({ ...s, [taskName]: "success" }));
      setTimeout(
        () => setStatuses((s) => ({ ...s, [taskName]: "idle" })),
        3000,
      );
    } catch {
      setStatuses((s) => ({ ...s, [taskName]: "error" }));
    } finally {
      setSaving((s) => ({ ...s, [taskName]: false }));
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-5 max-w-3xl mx-auto">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Task Descriptions
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Edit short descriptions used in the benchmark directory and task
            guides. Homepage-specific overrides are managed in Landing Page.
          </p>
        </div>

        {dirty && (
          <p
            role="status"
            className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
          >
            Unsaved changes · save each edited field before leaving.
          </p>
        )}
        {error && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600"
          >
            {error}
            <button
              type="button"
              onClick={() => setRevision((n) => n + 1)}
              className="ml-3 underline"
            >
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="h-28 bg-slate-100 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {tasks.map((task) => {
              // Label and colour derive from the task name, so a task created here
              // looks the same as a built-in one.
              const displayName = taskLabel(task.name);
              const status = statuses[task.name] || "idle";
              const theme = taskTheme(task.name);
              return (
                <div
                  key={task.name}
                  className={`bg-white border rounded-xl p-5 space-y-3 shadow-sm transition-colors ${theme.border}`}
                >
                  {/* Task header */}
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-lg shrink-0"
                      style={{ backgroundColor: theme.hex + "15" }}
                    >
                      <Activity
                        className="h-4 w-4"
                        style={{ color: theme.hex }}
                      />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 leading-none">
                        {displayName}
                      </h2>
                      <span className="text-[11px] font-mono text-slate-400">
                        {task.name}
                      </span>
                    </div>
                  </div>

                  {/* Textarea */}
                  <textarea
                    aria-label={`${displayName} description`}
                    disabled={saving[task.name]}
                    value={drafts[task.name] ?? ""}
                    onChange={(e) =>
                      setDrafts((d) => ({ ...d, [task.name]: e.target.value }))
                    }
                    rows={3}
                    placeholder={`Description for ${displayName}...`}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all resize-none"
                  />

                  {/* Actions row */}
                  <div className="flex items-center justify-end gap-2">
                    <Link
                      className="content-button mr-auto"
                      href={`/admin/pages/${encodeURIComponent(`guide/${taskSlug(task.name)}`)}`}
                    >
                      Edit formatted guide
                    </Link>
                    {status === "success" &&
                      drafts[task.name] === (task.description ?? "") && (
                        <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                          <CheckCircle className="h-3 w-3" /> Saved
                        </span>
                      )}
                    {status === "error" && (
                      <span className="flex items-center gap-1 text-xs text-red-500 font-medium">
                        <AlertCircle className="h-3 w-3" /> Error saving
                      </span>
                    )}
                    <button
                      onClick={() => handleSave(task.name)}
                      disabled={
                        saving[task.name] ||
                        drafts[task.name] === (task.description ?? "")
                      }
                      className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-white text-xs font-semibold active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm"
                      style={{ backgroundColor: theme.hex }}
                    >
                      {saving[task.name] ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Save className="h-3 w-3" />
                      )}
                      {saving[task.name]
                        ? "Saving…"
                        : (drafts[task.name] ?? "") === (task.description ?? "")
                          ? "Saved"
                          : "Save changes"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
