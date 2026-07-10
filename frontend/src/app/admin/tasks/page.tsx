'use client';

import React, { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import { Activity, Loader2, CheckCircle, AlertCircle, Save } from 'lucide-react';
import { adminApi, TaskRead } from '@/services/api';

const TASK_DISPLAY_NAMES: Record<string, string> = {
  long_term_forecasting: 'Long-Term Forecasting',
  short_term_forecasting: 'Short-Term Forecasting',
  imputation: 'Imputation',
  anomaly_detection: 'Anomaly Detection',
  classification: 'Classification',
};

const TASK_THEME: Record<string, { color: string; border: string; bg: string; text: string }> = {
  long_term_forecasting: {
    color: '#2563eb',
    border: 'border-blue-200 hover:border-blue-300',
    bg: 'bg-blue-50/20',
    text: 'text-blue-600',
  },
  short_term_forecasting: {
    color: '#059669',
    border: 'border-emerald-200 hover:border-emerald-300',
    bg: 'bg-emerald-50/20',
    text: 'text-emerald-600',
  },
  imputation: {
    color: '#d97706',
    border: 'border-amber-200 hover:border-amber-300',
    bg: 'bg-amber-50/20',
    text: 'text-amber-600',
  },
  classification: {
    color: '#7c3aed',
    border: 'border-violet-200 hover:border-violet-300',
    bg: 'bg-violet-50/20',
    text: 'text-violet-600',
  },
  anomaly_detection: {
    color: '#e11d48',
    border: 'border-rose-200 hover:border-rose-300',
    bg: 'bg-rose-50/20',
    text: 'text-rose-600',
  },
};

export default function AdminTasksPage() {
  const [tasks, setTasks] = useState<TaskRead[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [statuses, setStatuses] = useState<Record<string, 'success' | 'error' | 'idle'>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi.listTasks()
      .then(data => {
        setTasks(data);
        const init: Record<string, string> = {};
        data.forEach(t => { init[t.name] = t.description || ''; });
        setDrafts(init);
      })
      .catch(() => setError('Failed to load tasks.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (taskName: string) => {
    setSaving(s => ({ ...s, [taskName]: true }));
    setStatuses(s => ({ ...s, [taskName]: 'idle' }));
    try {
      await adminApi.updateTask(taskName, drafts[taskName]);
      setStatuses(s => ({ ...s, [taskName]: 'success' }));
      setTimeout(() => setStatuses(s => ({ ...s, [taskName]: 'idle' })), 3000);
    } catch {
      setStatuses(s => ({ ...s, [taskName]: 'error' }));
    } finally {
      setSaving(s => ({ ...s, [taskName]: false }));
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-5 max-w-3xl mx-auto">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Task Descriptions</h1>
          <p className="text-sm text-slate-500 mt-1">
            Edit the description shown on each benchmark task card on the homepage.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map(i => <div key={i} className="h-28 bg-slate-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <div className="space-y-4">
            {tasks.map(task => {
              const displayName = TASK_DISPLAY_NAMES[task.name] || task.name;
              const status = statuses[task.name] || 'idle';
              const theme = TASK_THEME[task.name] || TASK_THEME.long_term_forecasting;
              return (
                <div
                  key={task.name}
                  className={`bg-white border rounded-xl p-5 space-y-3 shadow-sm transition-colors ${theme.border}`}
                >
                  {/* Task header */}
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg shrink-0" style={{ backgroundColor: theme.color + '15' }}>
                      <Activity className="h-4 w-4" style={{ color: theme.color }} />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 leading-none">{displayName}</h2>
                      <span className="text-[11px] font-mono text-slate-400">{task.name}</span>
                    </div>
                  </div>

                  {/* Textarea */}
                  <textarea
                    value={drafts[task.name] ?? ''}
                    onChange={e => setDrafts(d => ({ ...d, [task.name]: e.target.value }))}
                    rows={3}
                    placeholder={`Description for ${displayName}...`}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all resize-none"
                  />

                  {/* Actions row */}
                  <div className="flex items-center justify-end gap-2">
                    {status === 'success' && (
                      <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
                        <CheckCircle className="h-3 w-3" /> Saved
                      </span>
                    )}
                    {status === 'error' && (
                      <span className="flex items-center gap-1 text-xs text-red-500 font-medium">
                        <AlertCircle className="h-3 w-3" /> Error saving
                      </span>
                    )}
                    <button
                      onClick={() => handleSave(task.name)}
                      disabled={saving[task.name]}
                      className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-white text-xs font-semibold active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm"
                      style={{ backgroundColor: theme.color }}
                    >
                      {saving[task.name] ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                      Save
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
