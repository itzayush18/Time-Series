import { useEffect, useState } from 'react';
import { api, TaskConfig } from '@/services/api';

/**
 * Task presentation, derived from the task name instead of listed per task.
 *
 * Every hardcoded `Record<string, ...>` of the five built-in tasks used to live
 * in the component that rendered it, so a task an admin created through
 * /admin/tasks showed up unlabelled, uncoloured, or not at all. The rule here is
 * that no lookup may *dead-end* an unknown task: labels and slugs are derived
 * from the name, and the one remaining table (`PINNED_SLOTS`) falls through to a
 * hash. Anything an admin should be able to choose per task belongs in the
 * database, not in another literal.
 */

/**
 * Any spelling of a task -> its canonical name. Slugs (`long-term-forecasting`)
 * and display labels (`Long Term Forecasting`) both fold to
 * `long_term_forecasting`, because callers have all three forms: routes carry
 * slugs, /papers stores labels as paper categories, and the API returns names.
 * Every lookup in this file goes through here, so one spelling can never pick up
 * a different colour than another.
 */
export function canonicalTaskName(name: string): string {
  return name.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

/** Task name -> URL segment used by /leaderboard/<task> and guide page slugs. */
export function taskSlug(name: string): string {
  return canonicalTaskName(name).replace(/_/g, '-');
}

/** `long_term_forecasting` -> `Long Term Forecasting`. */
export function taskLabel(name: string): string {
  if (!name) return '';
  return canonicalTaskName(name)
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** Class strings are literal so Tailwind's scanner keeps them. */
const PALETTE = [
  { hex: '#2563eb', pill: 'bg-blue-100 text-blue-700',       card: 'bg-blue-50 border-blue-200 hover:bg-blue-100 hover:border-blue-400',             iconBg: 'bg-blue-50 text-blue-600 ring-blue-100',       tabActive: 'bg-blue-600 text-white shadow-blue-200',       badge: 'bg-blue-50 text-blue-700 border-blue-200',       border: 'border-blue-200 hover:border-blue-300',       text: 'text-blue-600' },
  { hex: '#059669', pill: 'bg-emerald-100 text-emerald-700', card: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-400', iconBg: 'bg-emerald-50 text-emerald-600 ring-emerald-100', tabActive: 'bg-emerald-600 text-white shadow-emerald-200', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', border: 'border-emerald-200 hover:border-emerald-300', text: 'text-emerald-600' },
  { hex: '#d97706', pill: 'bg-amber-100 text-amber-700',     card: 'bg-amber-50 border-amber-200 hover:bg-amber-100 hover:border-amber-400',         iconBg: 'bg-amber-50 text-amber-600 ring-amber-100',     tabActive: 'bg-amber-500 text-white shadow-amber-200',     badge: 'bg-amber-50 text-amber-700 border-amber-200',     border: 'border-amber-200 hover:border-amber-300',     text: 'text-amber-600' },
  { hex: '#7c3aed', pill: 'bg-violet-100 text-violet-700',   card: 'bg-violet-50 border-violet-200 hover:bg-violet-100 hover:border-violet-400',     iconBg: 'bg-violet-50 text-violet-600 ring-violet-100',   tabActive: 'bg-violet-600 text-white shadow-violet-200',   badge: 'bg-violet-50 text-violet-700 border-violet-200',   border: 'border-violet-200 hover:border-violet-300',   text: 'text-violet-600' },
  { hex: '#e11d48', pill: 'bg-rose-100 text-rose-700',       card: 'bg-rose-50 border-rose-200 hover:bg-rose-100 hover:border-rose-400',             iconBg: 'bg-rose-50 text-rose-600 ring-rose-100',       tabActive: 'bg-rose-600 text-white shadow-rose-200',       badge: 'bg-rose-50 text-rose-700 border-rose-200',       border: 'border-rose-200 hover:border-rose-300',       text: 'text-rose-600' },
  { hex: '#0d9488', pill: 'bg-teal-100 text-teal-700',       card: 'bg-teal-50 border-teal-200 hover:bg-teal-100 hover:border-teal-400',             iconBg: 'bg-teal-50 text-teal-600 ring-teal-100',       tabActive: 'bg-teal-600 text-white shadow-teal-200',       badge: 'bg-teal-50 text-teal-700 border-teal-200',       border: 'border-teal-200 hover:border-teal-300',       text: 'text-teal-600' },
  { hex: '#4f46e5', pill: 'bg-indigo-100 text-indigo-700',   card: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100 hover:border-indigo-400',     iconBg: 'bg-indigo-50 text-indigo-600 ring-indigo-100',   tabActive: 'bg-indigo-600 text-white shadow-indigo-200',   badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',   border: 'border-indigo-200 hover:border-indigo-300',   text: 'text-indigo-600' },
  { hex: '#ea580c', pill: 'bg-orange-100 text-orange-700',   card: 'bg-orange-50 border-orange-200 hover:bg-orange-100 hover:border-orange-400',     iconBg: 'bg-orange-50 text-orange-600 ring-orange-100',   tabActive: 'bg-orange-600 text-white shadow-orange-200',   badge: 'bg-orange-50 text-orange-700 border-orange-200',   border: 'border-orange-200 hover:border-orange-300',   text: 'text-orange-600' },
] as const;

export type TaskTheme = (typeof PALETTE)[number];

/**
 * Palette slots for the names the site ships with, in the order PALETTE was
 * built for them — these are the `--color-task-*` values in globals.css.
 *
 * A hash cannot deliver this: five names into eight slots collide ~79% of the
 * time, and `long_term_forecasting` / `short_term_forecasting` both landed on
 * slot 7, which is why they turned the same colour. Distinctness is a property
 * of the *set*, so it has to be assigned, not derived.
 *
 * An unlisted name still falls through to the hash, so a task an admin creates
 * is coloured rather than blank. ponytail: extend this only for names the site
 * ships with — letting an admin pick a task's colour means a column on `tasks`.
 */
const PINNED_SLOTS: Record<string, number> = {
  long_term_forecasting: 0,
  short_term_forecasting: 1,
  imputation: 2,
  classification: 3,
  anomaly_detection: 4,
  overall: 5, // the aggregate leaderboard tab, not a task
};

function hashName(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** Stable colours for a task, keyed only on its name. Accepts slug or name. */
export function taskTheme(name: string): TaskTheme {
  const canonical = canonicalTaskName(name);
  return PALETTE[PINNED_SLOTS[canonical] ?? hashName(canonical) % PALETTE.length];
}

/** `↓ lower is better` / `↑ higher is better` for a metric's direction. */
export function directionLabel(higherIsBetter: boolean): string {
  return higherIsBetter ? '↑ higher is better' : '↓ lower is better';
}

/**
 * Metric value -> 0-100 index, mirroring RankingService.get_overall_leaderboard
 * so a chart and the leaderboard cannot disagree. Change both together.
 */
export function normaliseScore(value: number, higherIsBetter: boolean): number {
  return higherIsBetter ? value * 100 : Math.max(0, 1 - value) * 100;
}

/** Metric names a task accepts, ranking metric first. */
export function metricNames(config: TaskConfig | undefined): string[] {
  if (!config) return [];
  const names = config.metrics.map((m) => m.name);
  const primary = config.primary_metric;
  if (!primary || names[0] === primary) return names;
  return [primary, ...names.filter((n) => n !== primary)];
}

/**
 * GET /tasks/config once per component. Every task tab, metric column and sort
 * direction on the site should come from this rather than a local array.
 */
export function useTaskConfigs(): { configs: TaskConfig[]; loading: boolean; error: string | null } {
  const [configs, setConfigs] = useState<TaskConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getTaskConfigs()
      .then((c) => {
        if (!cancelled) setConfigs(c);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load tasks.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { configs, loading, error };
}
