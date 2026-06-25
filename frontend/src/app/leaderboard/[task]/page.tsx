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

const TASK_TEXT_COLORS: Record<string, string> = {
  long_term_forecasting: 'text-blue-500',
  short_term_forecasting: 'text-emerald-500',
  imputation: 'text-amber-500',
  classification: 'text-purple-500',
  anomaly_detection: 'text-rose-500'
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

        // Select the first dataset automatically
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

  // List of datasets having results for this task
  const datasets = useMemo(() => {
    return Array.from(new Set(results.map((r) => r.dataset.name)));
  }, [results]);

  // Format data for the selected dataset
  const tableData = useMemo<Record<string, any>[]>(() => {
    if (!selectedDataset || !meta) return [];

    // Filter results for the current dataset
    const dsResults = results.filter((r) => r.dataset.name === selectedDataset);

    // Group by model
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

    // Compile rows
    const rows = Object.entries(modelGroups).map(([mName, scores]) => {
      const row: Record<string, any> = {
        model_name: mName,
        horizon: modelDetails[mName]?.horizon || null,
        lookback: modelDetails[mName]?.lookback || null,
        ...scores
      };
      return row;
    });

    // Sort by primary metric
    const primary = meta.primaryMetric;
    const isHigherBetter = ['Accuracy', 'F1', 'Precision', 'Recall'].includes(primary);

    rows.sort((a, b) => {
      const aVal = a[primary];
      const bVal = b[primary];

      if (aVal === undefined) return 1;
      if (bVal === undefined) return -1;

      return isHigherBetter ? bVal - aVal : aVal - bVal;
    });

    // Assign rank
    return rows.map((row, idx) => ({
      rank: idx + 1,
      ...row
    }));
  }, [results, selectedDataset, meta]);

  // Construct Columns dynamically based on task metrics
  const columns = useMemo(() => {
    if (!meta) return [];

    const cols: Column<any>[] = [
      {
        key: 'rank',
        label: 'Rank',
        sortable: true,
        align: 'center',
        render: (item) => {
          if (item.rank === 1) return <span className="text-lg">🥇</span>;
          if (item.rank === 2) return <span className="text-lg">🥈</span>;
          if (item.rank === 3) return <span className="text-lg">🥉</span>;
          return (
            <span className="inline-flex items-center justify-center h-6 w-6 rounded-full font-bold text-xs text-muted-foreground/80 bg-muted/20 border border-border/40">
              {item.rank}
            </span>
          );
        }
      },
      {
        key: 'model_name',
        label: 'Model Name',
        sortable: true,
        render: (item) => (
          <div className="flex flex-col">
            <Link href={`/models/${item.model_name}`} className="font-bold text-blue-500 hover:underline">
              {item.model_name}
            </Link>
            {item.horizon && (
              <span className="text-[10px] text-muted-foreground mt-0.5">
                horizon: {item.horizon} | lookback: {item.lookback || '-'}
              </span>
            )}
          </div>
        )
      }
    ];

    // Add metric columns
    meta.metrics.forEach((metric) => {
      const arrow = ['Accuracy', 'F1', 'Precision', 'Recall'].includes(metric) ? '↑' : '↓';
      cols.push({
        key: metric,
        label: `${metric} ${arrow}`,
        sortable: true,
        render: (item) => (
          <span className={metric === meta.primaryMetric ? 'font-bold text-foreground' : 'text-muted-foreground'}>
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
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-bold text-foreground">Task Not Found</h2>
        <p className="text-muted-foreground mt-2">The task &ldquo;{taskName}&rdquo; is not registered on this platform.</p>
        <Link href="/" className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-bold text-foreground">Error Loading Benchmarks</h2>
        <p className="text-muted-foreground mt-2 max-w-md">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Retry Load
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Navigation & Header */}
      <div className="space-y-4">
        <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Dashboard</span>
        </Link>

        <div>
          <h1 className="text-2xl font-black text-foreground flex items-center gap-2">
            <Layers className={`h-6 w-6 ${TASK_TEXT_COLORS[taskName] || 'text-primary'}`} />
            <span>{meta.title} Leaderboard</span>
          </h1>
          <p className="text-muted-foreground mt-1 text-sm max-w-2xl">
            {meta.description} Rankings are dynamically compiled based on the primary metric ({meta.primaryMetric}).
          </p>
        </div>
      </div>

      {/* Dataset Tabs Layout */}
      <div className="space-y-6">
        <div>
          <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block mb-3">
            Select Dataset
          </span>
          {datasets.length === 0 && !loading ? (
            <div className="text-sm text-muted-foreground bg-card border border-border rounded-lg p-6 text-center">
              No active benchmark datasets found for this task.
            </div>
          ) : (
            <div className="flex gap-1.5 bg-muted/60 p-1.5 rounded-xl border border-border/80 w-fit flex-wrap">
              {datasets.map((ds) => (
                <button
                  key={ds}
                  onClick={() => setSelectedDataset(ds)}
                  className={`px-4 py-2 text-xs font-bold rounded-lg transition-all duration-200 cursor-pointer ${
                    selectedDataset === ds
                      ? 'bg-card text-foreground shadow-sm border border-border/50'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {ds}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Dataset Table Render */}
        {selectedDataset && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5 font-medium">
                <Library className="h-4 w-4" />
                <span>Dataset: <strong className="text-foreground">{selectedDataset}</strong></span>
              </div>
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
