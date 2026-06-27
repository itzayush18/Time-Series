'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, ResultRead } from '@/services/api';
import Table, { Column } from '@/components/Table';
import { AlertCircle, ArrowLeft, Layers, Library } from 'lucide-react';

interface TaskMetaInfo {
  title: string;
  description: string;
  primaryMetric: string;
  metrics: string[];
}

const TASK_META: Record<string, TaskMetaInfo> = {
  long_term_forecasting: {
    title: 'Long-Term Forecasting',
    description: 'Predicting values over a long time horizon. Lower values for MSE and MAE indicate superior model performance.',
    primaryMetric: 'MSE',
    metrics: ['MSE', 'MAE']
  },
  short_term_forecasting: {
    title: 'Short-Term Forecasting',
    description: 'Predicting values over a short time horizon. Evaluation metrics are SMAPE, MASE, and OWA (lower is better).',
    primaryMetric: 'SMAPE',
    metrics: ['SMAPE', 'MASE', 'OWA']
  },
  imputation: {
    title: 'Imputation',
    description: 'Reconstructing missing values in time series curves. Evaluated using reconstruction MSE and MAE (lower is better).',
    primaryMetric: 'MSE',
    metrics: ['MSE', 'MAE']
  },
  classification: {
    title: 'Classification',
    description: 'Categorizing time series curves into discrete classes. Evaluated on classification accuracy (higher is better).',
    primaryMetric: 'Accuracy',
    metrics: ['Accuracy']
  },
  anomaly_detection: {
    title: 'Anomaly Detection',
    description: 'Identifying outlier events or sequences. Evaluated on precision, recall, and F1 score (higher is better).',
    primaryMetric: 'F1',
    metrics: ['F1', 'Precision', 'Recall']
  }
};

const TASK_COLOR_VAR: Record<string, string> = {
  long_term_forecasting: '--color-task-ltf',
  short_term_forecasting: '--color-task-stf',
  imputation: '--color-task-imp',
  classification: '--color-task-cls',
  anomaly_detection: '--color-task-ad'
};

export default function TaskDetails() {
  const params = useParams();
  const taskName = params.task as string;
  const meta = TASK_META[taskName];

  const [results, setResults] = useState<ResultRead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDataset, setSelectedDataset] = useState<string>('');

  useEffect(() => {
    async function loadTaskResults() {
      if (!meta) return;
      try {
        setLoading(true);
        setError(null);
        const res = await api.getResults({ task: taskName });
        setResults(res);

        const datasets = Array.from(new Set(res.map((r) => r.dataset.name)));
        if (datasets.length > 0) {
          setSelectedDataset(datasets[0]);
        }
      } catch (err: any) {
        setError(err.message || 'Failed to load task benchmarks.');
      } finally {
        setLoading(false);
      }
    }
    loadTaskResults();
  }, [taskName, meta]);

  const datasets = useMemo(() => {
    return Array.from(new Set(results.map((r) => r.dataset.name)));
  }, [results]);

  const tableData = useMemo<Record<string, any>[]>(() => {
    if (!selectedDataset || !meta) return [];

    const dsResults = results.filter((r) => r.dataset.name === selectedDataset);

    const modelGroups: Record<string, Record<string, number>> = {};
    const modelDetails: Record<string, { horizon: number | null; lookback: number | null }> = {};

    dsResults.forEach((r) => {
      const mName = r.model.name;
      if (!modelGroups[mName]) {
        modelGroups[mName] = {};
      }
      modelGroups[mName][r.metric.name] = r.value;
      if (r.prediction_horizon || r.lookback_window) {
        modelDetails[mName] = {
          horizon: r.prediction_horizon,
          lookback: r.lookback_window
        };
      }
    });

    const rows = Object.entries(modelGroups).map(([mName, scores]) => {
      const row: Record<string, any> = {
        model_name: mName,
        horizon: modelDetails[mName]?.horizon || null,
        lookback: modelDetails[mName]?.lookback || null,
        ...scores
      };
      return row;
    });

    const primary = meta.primaryMetric;
    const isHigherBetter = ['Accuracy', 'F1', 'Precision', 'Recall'].includes(primary);

    rows.sort((a, b) => {
      const aVal = a[primary];
      const bVal = b[primary];

      if (aVal === undefined) return 1;
      if (bVal === undefined) return -1;

      return isHigherBetter ? bVal - aVal : aVal - bVal;
    });

    return rows.map((row, idx) => ({
      rank: idx + 1,
      ...row
    }));
  }, [results, selectedDataset, meta]);

  const columns = useMemo(() => {
    if (!meta) return [];

    const cols: Column<any>[] = [
      {
        key: 'rank',
        label: 'Rank',
        sortable: true,
        align: 'center',
        render: (item) => (
          <span className={`inline-flex items-center justify-center h-6 w-6 rounded text-xs font-bold border ${
            item.rank === 1 ? 'bg-amber-100 text-amber-900 border-amber-200' :
            item.rank === 2 ? 'bg-slate-100 text-slate-900 border-slate-200' :
            item.rank === 3 ? 'bg-orange-100 text-orange-950 border-orange-200' :
            'bg-zinc-100 text-zinc-800 border-zinc-200'
          }`}>
            {item.rank}
          </span>
        )
      },
      {
        key: 'model_name',
        label: 'Model',
        sortable: true,
        render: (item) => (
          <div className="flex flex-col">
            <Link href={`/models/${item.model_name}`} className="font-medium text-[var(--accent)] hover:underline">
              {item.model_name}
            </Link>
            {item.horizon && (
              <span className="text-[10px] text-[var(--muted)] mt-0.5">
                horizon: {item.horizon} | lookback: {item.lookback || '-'}
              </span>
            )}
          </div>
        )
      }
    ];

    meta.metrics.forEach((metric) => {
      cols.push({
        key: metric,
        label: metric,
        sortable: true,
        render: (item) => (
          <span className={metric === meta.primaryMetric ? 'font-semibold' : 'text-[var(--muted)]'}>
            {item[metric] !== undefined ? item[metric].toFixed(3) : '-'}
          </span>
        )
      });
    });

    return cols;
  }, [meta]);

  if (!meta) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-10 w-10 text-[var(--destructive)] mb-4" />
        <h2 className="text-lg font-semibold">Task Not Found</h2>
        <p className="text-[var(--muted)] mt-2 text-sm">The task &ldquo;{taskName}&rdquo; is not registered on this platform.</p>
        <Link href="/" className="mt-6 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-10 w-10 text-[var(--destructive)] mb-4" />
        <h2 className="text-lg font-semibold">Error Loading Benchmarks</h2>
        <p className="text-[var(--muted)] mt-2 text-sm max-w-md">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-6 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity"
        >
          Retry Load
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link href="/" className="inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--text)] transition-all btn-interactive">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Dashboard</span>
        </Link>

        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Layers className="h-5 w-5" style={{ color: `var(${TASK_COLOR_VAR[taskName] || '--color-task-ltf'})` }} />
            <span>{meta.title} Leaderboard</span>
          </h1>
          <p className="text-[var(--muted)] mt-1 text-sm">
            {meta.description}
          </p>
        </div>
      </div>

      <div className="space-y-6">
        <div>
          {datasets.length === 0 && !loading ? (
            <div className="text-sm text-[var(--muted)] bg-[var(--surface)] border border-[var(--line)] rounded-lg p-6 text-center">
              No active benchmark datasets found for this task.
            </div>
          ) : (
            <div className="flex gap-1.5 bg-zinc-100 p-1 rounded-lg border border-zinc-200 w-fit flex-wrap">
              {datasets.map((ds) => (
                <button
                  key={ds}
                  onClick={() => setSelectedDataset(ds)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-all btn-interactive ${
                    selectedDataset === ds
                      ? 'bg-white text-black shadow-sm border border-zinc-200'
                      : 'text-[var(--muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {ds}
                </button>
              ))}
            </div>
          )}
        </div>

        {selectedDataset && (
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
              <Library className="h-3.5 w-3.5" />
              <span>Dataset: <strong className="text-[var(--text)]">{selectedDataset}</strong></span>
            </div>

            <Table
              columns={columns}
              data={tableData}
              loading={loading}
              searchPlaceholder="Search model name..."
              searchKeys={['model_name']}
              exportFileName={`ts-leaderboard-${taskName}-${selectedDataset}`}
              itemsPerPage={10}
            />
          </div>
        )}
      </div>
    </div>
  );
}
