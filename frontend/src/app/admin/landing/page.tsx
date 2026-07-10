'use client';

import React, { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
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
  TrendingUp,
  Clock,
  Database,
  Layers
} from 'lucide-react';
import { adminApi } from '@/services/api';

interface SettingItem {
  id: number;
  key: string;
  value: string;
  description: string | null;
}

const SETTING_DISPLAY: Record<string, string> = {
  site_title: 'Site / Tab Title',
  site_subtitle: 'Hero Subtitle Description',
  hero_title_line1: 'Hero Title — Line 1',
  hero_title_highlight: 'Hero Title — Highlighted Word',
  task_desc_long_term_forecasting: 'Long-Term Forecasting Description',
  task_desc_short_term_forecasting: 'Short-Term Forecasting Description',
  task_desc_imputation: 'Imputation Description',
  task_desc_classification: 'Classification Description',
  task_desc_anomaly_detection: 'Anomaly Detection Description',
};

const SETTING_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  site_title: Globe,
  site_subtitle: AlignLeft,
  hero_title_line1: Type,
  hero_title_highlight: Sparkles,
  task_desc_long_term_forecasting: TrendingUp,
  task_desc_short_term_forecasting: Clock,
  task_desc_imputation: Database,
  task_desc_classification: Layers,
  task_desc_anomaly_detection: AlertCircle,
};

const TASK_THEME: Record<string, { color: string; bg: string; text: string }> = {
  long_term_forecasting: { color: '#2563eb', bg: 'bg-blue-500/10', text: 'text-blue-600' },
  short_term_forecasting: { color: '#059669', bg: 'bg-emerald-500/10', text: 'text-emerald-600' },
  imputation: { color: '#d97706', bg: 'bg-amber-500/10', text: 'text-amber-600' },
  classification: { color: '#7c3aed', bg: 'bg-violet-500/10', text: 'text-violet-600' },
  anomaly_detection: { color: '#e11d48', bg: 'bg-rose-500/10', text: 'text-rose-600' },
};

export default function AdminLandingPage() {
  const [settings, setSettings] = useState<SettingItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [statuses, setStatuses] = useState<Record<string, 'success' | 'error' | 'idle'>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi.listSettings()
      .then(data => {
        setSettings(data);
        const init: Record<string, string> = {};
        data.forEach(s => { init[s.key] = s.value; });
        setDrafts(init);
      })
      .catch(() => setError('Failed to load landing page settings.'))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (key: string) => {
    setSaving(s => ({ ...s, [key]: true }));
    try {
      await adminApi.updateSetting(key, drafts[key]);
      setStatuses(s => ({ ...s, [key]: 'success' }));
      setTimeout(() => setStatuses(s => ({ ...s, [key]: 'idle' })), 3000);
    } catch {
      setStatuses(s => ({ ...s, [key]: 'error' }));
    } finally {
      setSaving(s => ({ ...s, [key]: false }));
    }
  };

  const heroKeys = ['hero_title_line1', 'hero_title_highlight', 'site_subtitle', 'site_title'];
  const taskKeys = ['task_desc_long_term_forecasting', 'task_desc_short_term_forecasting', 'task_desc_imputation', 'task_desc_classification', 'task_desc_anomaly_detection'];

  const groups = [
    { label: 'Hero & Metadata Config', keys: heroKeys, icon: Layout },
    { label: 'Benchmark Task Descriptions', keys: taskKeys, icon: Activity },
  ];

  const renderField = (setting: SettingItem) => {
    const isLong = setting.key.startsWith('task_desc_') || setting.key === 'site_subtitle';
    const displayName = SETTING_DISPLAY[setting.key] || setting.key;
    const status = statuses[setting.key] || 'idle';
    const isTask = setting.key.startsWith('task_desc_');
    const taskName = isTask ? setting.key.replace('task_desc_', '') : '';
    const theme = isTask ? TASK_THEME[taskName] : null;
    const IconComponent = SETTING_ICONS[setting.key] || Layout;

    return (
      <div key={setting.key} className="bg-white border border-slate-200 hover:border-amber-300 rounded-xl p-5 space-y-3 shadow-sm transition-colors">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3">
            <div 
              className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 mt-0.5 ${
                theme ? `${theme.bg} ${theme.text}` : 'bg-amber-500/10 text-amber-600'
              }`}
            >
              <IconComponent className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">{displayName}</h3>
              {isTask && (
                <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 bg-amber-50 text-amber-600 border border-amber-500/20">
                  {taskName.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                </span>
              )}
              {setting.description && !isTask && (
                <div className="flex items-start gap-1.5 mt-1.5">
                  <Info className="h-3.5 w-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-500 leading-normal">{setting.description}</p>
                </div>
              )}
            </div>
          </div>
          <span className="text-[10px] font-mono text-slate-400 shrink-0 mt-0.5 bg-slate-100 px-1.5 py-0.5 rounded">{setting.key}</span>
        </div>

        {isLong ? (
          <textarea
            value={drafts[setting.key] ?? ''}
            onChange={e => setDrafts(d => ({ ...d, [setting.key]: e.target.value }))}
            rows={3}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all resize-none"
          />
        ) : (
          <input
            type="text"
            value={drafts[setting.key] ?? ''}
            onChange={e => setDrafts(d => ({ ...d, [setting.key]: e.target.value }))}
            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
          />
        )}

        <div className="flex items-center justify-end gap-2">
          {status === 'success' && (
            <span className="flex items-center gap-1 text-xs text-emerald-600 font-semibold animate-fade-in">
              <CheckCircle className="h-3.5 w-3.5" /> Saved
            </span>
          )}
          {status === 'error' && (
            <span className="flex items-center gap-1 text-xs text-red-500 font-semibold animate-fade-in">
              <AlertCircle className="h-3.5 w-3.5" /> Error saving
            </span>
          )}
          <button
            onClick={() => handleSave(setting.key)}
            disabled={saving[setting.key]}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold active:scale-[0.98] transition-all disabled:opacity-60 shadow-sm shadow-amber-600/10"
          >
            {saving[setting.key] ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
            Save Settings
          </button>
        </div>
      </div>
    );
  };

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-3xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 shadow-sm">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Landing Page Settings</h1>
            <p className="text-sm text-slate-500 mt-1">
              Edit the homepage hero header, descriptions for benchmark tasks, and SEO metadata.
            </p>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-28 bg-slate-100 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <div className="space-y-8">
            {groups.map(group => {
              const groupSettings = settings.filter(s => group.keys.includes(s.key));
              if (groupSettings.length === 0) return null;
              const GroupIcon = group.icon;
              return (
                <div key={group.label} className="space-y-3">
                  <div className="flex items-center gap-2 px-1">
                    <GroupIcon className="h-4 w-4 text-amber-500" />
                    <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest">{group.label}</h2>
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
