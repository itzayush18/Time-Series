'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api, TaskSummary, OverallLeaderboardEntry } from '@/services/api';
import {
  TaskDistributionPieChart,
  OverallScoreDistributionHistogram
} from '@/components/Charts';
import {
  TrendingUp,
  Database,
  Layers,
  ChevronRight,
  Activity,
  Clock,
  AlertCircle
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
  imputation: 'Reconstructs missing values in historical sequences from corrupted or incomplete sensor data. Tested at 12.5% to 50% mask rates.',
  classification: 'Assigns category labels to entire time series snippets for ECG, gesture, or fault recognition. Measured by classification accuracy.',
  anomaly_detection: 'Identifies outlier events in streaming data for fraud, cybersecurity, and system health monitoring. Evaluated via F1, precision, and recall.'
};

export default function Dashboard() {
  const [tasks, setTasks] = useState<TaskSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<OverallLeaderboardEntry[]>([]);
  const [stats, setStats] = useState({ modelsCount: 0, datasetsCount: 0, resultsCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        setLoading(true);
        setError(null);

        const [tasksSummary, overallLdb, models, datasets, results] = await Promise.all([
          api.getTasksSummary(),
          api.getOverallLeaderboard(),
          api.getModels(),
          api.getDatasets(),
          api.getResults()
        ]);

        setTasks(tasksSummary);
        setLeaderboard(overallLdb);
        setStats({
          modelsCount: models.length,
          datasetsCount: datasets.length,
          resultsCount: results.length
        });
      } catch (err: any) {
        setError(err.message || 'Failed to load dashboard statistics.');
      } finally {
        setLoading(false);
      }
    }

    loadDashboardData();
  }, []);

  const pieChartData = React.useMemo(() => {
    return tasks.map((t) => ({
      name: TASK_DISPLAY_NAMES[t.task_name] || t.task_name,
      value: t.model_count + t.dataset_count || 1
    }));
  }, [tasks]);

  const scoresData = React.useMemo(() => {
    return leaderboard.map((l) => l.overall_score);
  }, [leaderboard]);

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
        <h1 className="text-2xl font-bold tracking-tight">Time Series Leaderboard</h1>
        <p className="text-[var(--muted)] mt-1 text-sm">
          An open research platform evaluating time-series forecasting, imputation, classification, and anomaly detection models.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-[var(--muted)] font-medium">Models</span>
              <p className="text-2xl font-bold mt-1">{stats.modelsCount}</p>
            </div>
            <div className="p-2.5 rounded-md" style={{ backgroundColor: 'color-mix(in srgb, var(--color-task-ltf) 15%, transparent)', color: 'var(--color-task-ltf)' }}>
              <Layers className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-[var(--muted)] font-medium">Datasets</span>
              <p className="text-2xl font-bold mt-1">{stats.datasetsCount}</p>
            </div>
            <div className="p-2.5 rounded-md" style={{ backgroundColor: 'color-mix(in srgb, var(--color-task-stf) 15%, transparent)', color: 'var(--color-task-stf)' }}>
              <Database className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs text-[var(--muted)] font-medium">Results</span>
              <p className="text-2xl font-bold mt-1">{stats.resultsCount}</p>
            </div>
            <div className="p-2.5 rounded-md" style={{ backgroundColor: 'color-mix(in srgb, var(--color-task-cls) 15%, transparent)', color: 'var(--color-task-cls)' }}>
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-base font-bold mb-4">Benchmark Tasks</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...tasks].sort((a, b) => {
            const order = ['long_term_forecasting', 'short_term_forecasting', 'imputation', 'classification', 'anomaly_detection'];
            return order.indexOf(a.task_name) - order.indexOf(b.task_name);
          }).map((task) => {
            const taskLabel = TASK_DISPLAY_NAMES[task.task_name] || task.task_name;
            const colorVar = `var(${TASK_COLOR_VAR[task.task_name] || '--color-task-ltf'})`;
            return (
              <div
                key={task.task_name}
                className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5 flex flex-col justify-between"
                style={{ borderLeftColor: colorVar, borderLeftWidth: '3px' }}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: colorVar }} />
                      <h3 className="font-semibold text-sm">{taskLabel}</h3>
                    </div>
                    {task.primary_metric && (
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded`} style={{ backgroundColor: `color-mix(in srgb, ${colorVar} 15%, transparent)`, color: colorVar }}>
                        {task.primary_metric}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--muted)] leading-relaxed min-h-[2.5rem]">
                    {TASK_DESCRIPTIONS[task.task_name] || task.description}
                  </p>

                  <div className="flex gap-4 border-t border-[var(--line)] mt-4 pt-4 text-xs">
                    <div>
                      <span className="text-[var(--muted)] block mb-0.5">Models</span>
                      <span className="font-semibold">{task.model_count}</span>
                    </div>
                    <div>
                      <span className="text-[var(--muted)] block mb-0.5">Datasets</span>
                      <span className="font-semibold">{task.dataset_count}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4">
                  <Link
                    href={`/leaderboard/${task.task_name}`}
                    className="flex items-center justify-center gap-1 w-full rounded-md bg-[var(--line)]/50 text-[var(--text)] hover:bg-[var(--line)] py-2 text-xs font-medium transition-colors"
                  >
                    <span>View Leaderboard</span>
                    <ChevronRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5 outline-none">
          <h3 className="text-sm font-bold mb-1">Benchmark Task Share</h3>
          <p className="text-xs text-[var(--muted)] mb-4">
            Model and dataset distribution across evaluation tasks.
          </p>
          <TaskDistributionPieChart data={pieChartData} />
        </div>

        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5 outline-none">
          <h3 className="text-sm font-bold mb-1">Overall Score Distribution</h3>
          <p className="text-xs text-[var(--muted)] mb-4">
            Spread of aggregated scores across evaluated models.
          </p>
          {scoresData.length > 0 ? (
            <OverallScoreDistributionHistogram scores={scoresData} />
          ) : (
            <div className="h-80 flex items-center justify-center text-sm text-[var(--muted)]">
              No scoring data available
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
