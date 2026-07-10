'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { api, contentApi, TaskSummary, OverallLeaderboardEntry } from '@/services/api';

import {
  TrendingUp,
  Database,
  Layers,
  ChevronRight,
  Activity,
  Clock,
  AlertCircle,
  Search
} from 'lucide-react';

const TASK_DISPLAY_NAMES: Record<string, string> = {
  long_term_forecasting: 'Long-Term Forecasting',
  short_term_forecasting: 'Short-Term Forecasting',
  imputation: 'Imputation',
  classification: 'Classification',
  anomaly_detection: 'Anomaly Detection'
};

const TASK_COLOR_VAR: Record<string, string> = {
  long_term_forecasting: '--color-task-ltf',
  short_term_forecasting: '--color-task-stf',
  imputation: '--color-task-imp',
  classification: '--color-task-cls',
  anomaly_detection: '--color-task-ad'
};

const TASK_DESCRIPTIONS: Record<string, string> = {
  long_term_forecasting: 'Predicts values far into the future using historical lookback windows. Evaluated on horizons of 96 to 720 steps.',
  short_term_forecasting: 'Forecasts adjacent values in the near horizon for high-frequency scenarios. Uses scale-independent metrics like SMAPE and MASE.',
  imputation: 'Reconstructs missing values in historical sequences from corrupted or incomplete sensor data.',
  classification: 'Assigns category labels to entire time series snippets for ECG, gesture, or fault recognition. Measured by classification accuracy.',
  anomaly_detection: 'Identifies outlier events in streaming data for fraud, cybersecurity, and system health monitoring.'
};

export default function Dashboard() {
  const [tasks, setTasks] = useState<TaskSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<OverallLeaderboardEntry[]>([]);
  const [stats, setStats] = useState({ modelsCount: 0, datasetsCount: 0, resultsCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [taskSearchQuery, setTaskSearchQuery] = useState('');
  
  // Dynamic site settings
  const [siteSettings, setSiteSettings] = useState<Record<string, string>>({
    site_title: 'Time Series Leaderboard',
    site_subtitle: 'An open research platform evaluating time-series forecasting, imputation, classification, and anomaly detection models.',
    hero_title_line1: 'Time Series',
    hero_title_highlight: 'Leaderboard',
  });

  const filteredTasks = useMemo(() => {
    if (!taskSearchQuery) return tasks;
    const query = taskSearchQuery.toLowerCase().trim();
    return tasks.filter(t => {
      const label = (TASK_DISPLAY_NAMES[t.task_name] || t.task_name).toLowerCase();
      const desc = (t.description || '').toLowerCase();
      return label.includes(query) || desc.includes(query);
    });
  }, [tasks, taskSearchQuery]);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        setLoading(true);
        setError(null);

        const [tasksSummary, overallLdb, models, datasets, results, settingsList] = await Promise.all([
          api.getTasksSummary(),
          api.getOverallLeaderboard(),
          api.getModels(),
          api.getDatasets(),
          api.getResults(),
          contentApi.getSettings().catch(() => [])
        ]);

        setTasks(tasksSummary);
        setLeaderboard(overallLdb);
        setStats({
          modelsCount: models.length,
          datasetsCount: datasets.length,
          resultsCount: results.length
        });

        if (settingsList && settingsList.length > 0) {
          const dict: Record<string, string> = {};
          settingsList.forEach((s: any) => { dict[s.key] = s.value; });
          setSiteSettings(prev => ({ ...prev, ...dict }));
          if (dict.site_title) {
            document.title = `${dict.site_title} — Model Benchmarking Platform`;
          }
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load dashboard statistics.');
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, []);



  if (loading) {
    return (
      <div className="space-y-6">
        <div className="animate-pulse space-y-2">
          <div className="h-7 bg-[var(--line)] rounded w-48"></div>
          <div className="h-4 bg-[var(--line)] rounded w-72"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 bg-[var(--surface)] border border-[var(--line)] rounded-lg animate-pulse"></div>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-48 bg-[var(--surface)] border border-[var(--line)] rounded-lg animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-10 w-10 text-[var(--destructive)] mb-4" />
        <h2 className="text-lg font-semibold">Error Loading Platform</h2>
        <p className="text-[var(--muted)] mt-2 text-sm max-w-md">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-6 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 leading-none">
          {siteSettings.hero_title_line1}{' '}
          <span className="text-[#e28a2b] bg-gradient-to-r from-[#e28a2b] to-[#c27829] bg-clip-text text-transparent">
            {siteSettings.hero_title_highlight}
          </span>
        </h1>
        <p className="text-[var(--muted)] mt-2 text-sm max-w-2xl leading-relaxed">
          {siteSettings.site_subtitle}
        </p>
      </div>


      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="premium-card">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-[var(--muted)] font-semibold uppercase tracking-wider">Models</span>
              <p className="text-3xl font-extrabold tracking-tight mt-1">{stats.modelsCount}</p>
            </div>
            <div className="p-2.5 rounded-md" style={{ backgroundColor: 'color-mix(in srgb, var(--color-task-ltf) 15%, transparent)', color: 'var(--color-task-ltf)' }}>
              <Layers className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="premium-card">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-[var(--muted)] font-semibold uppercase tracking-wider">Datasets</span>
              <p className="text-3xl font-extrabold tracking-tight mt-1">{stats.datasetsCount}</p>
            </div>
            <div className="p-2.5 rounded-md" style={{ backgroundColor: 'color-mix(in srgb, var(--color-task-stf) 15%, transparent)', color: 'var(--color-task-stf)' }}>
              <Database className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="premium-card">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-[var(--muted)] font-semibold uppercase tracking-wider">Results</span>
              <p className="text-3xl font-extrabold tracking-tight mt-1">{stats.resultsCount}</p>
            </div>
            <div className="p-2.5 rounded-md" style={{ backgroundColor: 'color-mix(in srgb, var(--color-task-cls) 15%, transparent)', color: 'var(--color-task-cls)' }}>
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
        </div>
      </div>

      <div>
        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between mb-4">
          <h2 className="text-base font-bold text-black">Benchmark Tasks</h2>
          <div className="relative w-full sm:max-w-xs">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <Search className="h-3.5 w-3.5 text-[var(--muted)]" />
            </div>
            <input
              type="text"
              className="block w-full rounded-md border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-xs text-black placeholder-slate-400 focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] transition-all shadow-sm"
              placeholder="Search benchmark tasks..."
              value={taskSearchQuery}
              onChange={(e) => setTaskSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <div className="text-center py-12 text-sm text-[var(--muted)] bg-white border border-[var(--line)] rounded-2xl shadow-sm">
            No benchmark tasks match your search query.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...filteredTasks].sort((a, b) => {
              const order = ['long_term_forecasting', 'short_term_forecasting', 'imputation', 'classification', 'anomaly_detection'];
              return order.indexOf(a.task_name) - order.indexOf(b.task_name);
            }).map((task) => {
              const taskLabel = TASK_DISPLAY_NAMES[task.task_name] || task.task_name;
              const colorVar = `var(${TASK_COLOR_VAR[task.task_name] || '--color-task-ltf'})`;
              return (
                <div
                  key={task.task_name}
                  className="premium-card flex flex-col justify-between"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${colorVar} 10%, #ffffff)`,
                    borderColor: `color-mix(in srgb, ${colorVar} 35%, #e2e8f0)`
                  }}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: colorVar }} />
                        <h3 className="font-bold text-sm uppercase tracking-wider">{taskLabel}</h3>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--muted)] leading-relaxed min-h-[2.5rem]">
                      {siteSettings[`task_desc_${task.task_name}`] || TASK_DESCRIPTIONS[task.task_name] || task.description}
                    </p>
 
                    <div className="flex gap-4 border-t border-[var(--line)] mt-4 pt-4 text-xs">
                      <div>
                        <span className="text-[var(--muted)] block mb-0.5">Models</span>
                        <span className="font-semibold text-black">{task.model_count}</span>
                      </div>
                      <div>
                        <span className="text-[var(--muted)] block mb-0.5">Datasets</span>
                        <span className="font-semibold text-black">{task.dataset_count}</span>
                      </div>
                      {task.primary_metric && (
                        <div>
                          <span className="text-[var(--muted)] block mb-0.5">Metric</span>
                          <span className="font-semibold text-black">{task.primary_metric}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4">
                    <Link
                      href={`/leaderboard/${task.task_name}`}
                      className="flex items-center justify-center gap-1 w-full rounded-md py-2 text-xs font-bold text-white transition-all btn-interactive shadow-sm hover:shadow-md"
                      style={{ backgroundColor: colorVar }}
                    >
                      <span>View Leaderboard</span>
                      <ChevronRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>


    </div>
  );
}
