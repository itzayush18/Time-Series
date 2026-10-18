"use client";

import React, { useEffect, useState } from "react";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import AdminLayout from "@/components/admin/AdminLayout";
import {
  FileText,
  Loader2,
  CheckCircle,
  AlertCircle,
  Save,
  Info,
  Activity,
  Layout,
  Globe,
  Type,
  Sparkles,
  AlignLeft,
} from "lucide-react";
import { adminApi } from "@/services/api";
import { taskLabel, taskTheme } from "@/lib/tasks";

interface SettingItem {
  id: number;
  key: string;
  value: string;
  description: string | null;
}

const TASK_DESC_PREFIX = "task_desc_";

const SETTING_DISPLAY: Record<string, string> = {
  site_title: "Homepage Browser Title",
  site_subtitle: "Hero Subtitle Description",
  hero_title_line1: "Hero Title — Line 1",
  hero_title_highlight: "Hero Title — Highlighted Word",
};

const SETTING_ICONS: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  site_title: Globe,
  site_subtitle: AlignLeft,
  hero_title_line1: Type,
  hero_title_highlight: Sparkles,
};

const HERO_KEYS = [
  "hero_title_line1",
  "hero_title_highlight",
  "site_subtitle",
  "site_title",
];

/** Grouped by key shape rather than a fixed list, so a `task_desc_<task>` row
 *  for a task an admin created lands in the right section, and any setting that
 *  matches neither still gets rendered instead of silently disappearing. */
const GROUPS = [
  {
    label: "Hero & Metadata Config",
    icon: Layout,
    match: (k: string) => HERO_KEYS.includes(k),
  },
  {
    label: "Homepage Task Description Overrides",
    icon: Activity,
    match: (k: string) => k.startsWith(TASK_DESC_PREFIX),
  },
  {
    label: "Other Settings",
    icon: Info,
    match: (k: string) =>
      !HERO_KEYS.includes(k) && !k.startsWith(TASK_DESC_PREFIX),
  },
];

export default function AdminLandingPage() {
  const [settings, setSettings] = useState<SettingItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [statuses, setStatuses] = useState<
    Record<string, "success" | "error" | "idle">
  >({});
  const [error, setError] = useState("");
  const dirty =
    !loading &&
    settings.some((setting) => (drafts[setting.key] ?? "") !== setting.value);
  useUnsavedChanges(dirty);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    adminApi
      .listSettings()
      .then((data) => {
        setError("");
        setSettings(data);
        const init: Record<string, string> = {};
        data.forEach((s) => {
          init[s.key] = s.value;
        });
        setDrafts(init);
      })
      .catch(() => setError("Failed to load landing page settings."))
      .finally(() => setLoading(false));
  }, [revision]);

  const handleSave = async (key: string) => {
    if (saving[key]) return;
    setSaving((s) => ({ ...s, [key]: true }));
    try {
      const result = await adminApi.updateSetting(key, drafts[key]);
      setSettings((s) =>
        s.map((item) =>
          item.key === key ? { ...item, value: result.value } : item,
        ),
      );
      setDrafts((d) => ({ ...d, [key]: result.value }));
      setStatuses((s) => ({ ...s, [key]: "success" }));
      setTimeout(() => setStatuses((s) => ({ ...s, [key]: "idle" })), 3000);
    } catch {
      setStatuses((s) => ({ ...s, [key]: "error" }));
    } finally {
      setSaving((s) => ({ ...s, [key]: false }));
    }
  };

  const renderField = (setting: SettingItem) => {
    const isTask = setting.key.startsWith(TASK_DESC_PREFIX);
    const isLong = isTask || setting.key === "site_subtitle";
    const status = statuses[setting.key] || "idle";
    const taskName = isTask ? setting.key.slice(TASK_DESC_PREFIX.length) : "";
    const label = isTask ? taskLabel(taskName) : "";
    const displayName =
      SETTING_DISPLAY[setting.key] ||
      (isTask ? `${label} Description` : setting.key);
    const accent = isTask ? taskTheme(taskName).hex : null;
    const IconComponent =
      SETTING_ICONS[setting.key] || (isTask ? Activity : Layout);

    return (
      <div
        key={setting.key}
        className="bg-white border border-slate-200 hover:border-amber-300 rounded-xl p-5 space-y-3 shadow-sm transition-colors"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg shrink-0 mt-0.5 bg-amber-500/10 text-amber-600"
              style={
                accent
                  ? { backgroundColor: `${accent}1a`, color: accent }
                  : undefined
              }
            >
              <IconComponent className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {displayName}
              </h3>
              {isTask && (
                <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 bg-amber-50 text-amber-600 border border-amber-500/20">
                  {label}
                </span>
              )}
              {setting.description && !isTask && (
                <div className="flex items-start gap-1.5 mt-1.5">
                  <Info className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-500 leading-normal">
                    {setting.description}
                  </p>
                </div>
              )}
            </div>
          </div>
          <span className="text-[10px] font-mono text-slate-400 shrink-0 mt-0.5 bg-slate-100 px-1.5 py-0.5 rounded">
            {setting.key}
          </span>
        </div>

        {isLong ? (
          <textarea
            aria-label={displayName}
            disabled={saving[setting.key]}
            value={drafts[setting.key] ?? ""}
            onChange={(e) =>
              setDrafts((d) => ({ ...d, [setting.key]: e.target.value }))
            }
            rows={3}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all resize-none"
          />
        ) : (
          <input
            aria-label={displayName}
            disabled={saving[setting.key]}
            type="text"
            value={drafts[setting.key] ?? ""}
            onChange={(e) =>
              setDrafts((d) => ({ ...d, [setting.key]: e.target.value }))
            }
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
          />
        )}

        <div className="flex items-center justify-end gap-2">
          {status === "success" && drafts[setting.key] === setting.value && (
            <span className="flex items-center gap-1 text-xs text-emerald-600 font-semibold animate-fade-in">
              <CheckCircle className="h-3.5 w-3.5" /> Saved
            </span>
          )}
          {status === "error" && (
            <span className="flex items-center gap-1 text-xs text-red-500 font-semibold animate-fade-in">
              <AlertCircle className="h-3.5 w-3.5" /> Error saving
            </span>
          )}
          <button
            onClick={() => handleSave(setting.key)}
            disabled={
              saving[setting.key] || drafts[setting.key] === setting.value
            }
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm shadow-amber-600/10"
          >
            {saving[setting.key] ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Save className="h-3 w-3" />
            )}
            {saving[setting.key]
              ? "Saving…"
              : drafts[setting.key] === setting.value
                ? "Saved"
                : "Save changes"}
          </button>
        </div>
      </div>
    );
  };

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 shadow-sm">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Landing Page Settings
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Edit the homepage hero, browser title and task card text. These
              fields use plain text.
            </p>
          </div>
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

        {!loading && !error && (
          <section
            aria-label="Homepage text preview"
            className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-10"
          >
            <p className="content-eyebrow">
              Homepage text preview ·{" "}
              {dirty ? "unsaved edits" : "saved version"}
            </p>
            <h2 className="mt-5 max-w-xl text-4xl font-semibold leading-tight tracking-tight text-slate-900">
              {drafts.hero_title_line1}
              <br />
              <span className="text-amber-700">
                {drafts.hero_title_highlight}
              </span>
            </h2>
            <p className="mt-5 max-w-xl whitespace-pre-line text-base leading-7 text-slate-500">
              {drafts.site_subtitle}
            </p>
            <p className="mt-5 text-xs text-slate-400">
              These fields use plain text. Use Guide Pages for formatted
              articles.
            </p>
          </section>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="h-28 bg-slate-100 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-8">
            {GROUPS.map((group) => {
              const groupSettings = settings.filter((s) => group.match(s.key));
              if (groupSettings.length === 0) return null;
              const GroupIcon = group.icon;
              return (
                <div key={group.label} className="space-y-3">
                  <div className="flex items-center gap-2 px-1">
                    <GroupIcon className="h-4 w-4 text-amber-500" />
                    <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                      {group.label}
                    </h2>
                  </div>
                  <div className="space-y-4">
                    {groupSettings.map(renderField)}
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
