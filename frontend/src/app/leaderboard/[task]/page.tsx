'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, ResultRead, TaskConfig } from '@/services/api';
import { metricNames, taskLabel, taskTheme } from '@/lib/tasks';
import Table, { Column } from '@/components/Table';
import { AlertCircle, ArrowLeft, Layers, Library } from 'lucide-react';

interface TaskMetaInfo {
  title: string;
  description: string;
  primaryMetric: string;
  metrics: string[];
}

export default function TaskDetails() {
  const params = useParams();
  const taskName = params?.task as string;

  const [results, setResults] = useState<ResultRead[]>([]);
  const [taskConfig, setTaskConfig] = useState<TaskConfig | null>(null);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDataset, setSelectedDataset] = useState<string>('');

  // Everything on this page comes from GET /tasks/config, so a metric an admin
  // adds to a task shows up here without a code change. Metrics observed in the
  // results fill in for a task with no configuration at all.
  const meta = useMemo<TaskMetaInfo | null>(() => {
    const configured = metricNames(taskConfig ?? undefined);
    const observed = Array.from(new Set(results.map((r) => r.metric.name)));
    const metrics = configured.length ? configured : observed;
    if (!taskConfig && metrics.length === 0) return null;
    const title = taskLabel(taskConfig?.name || taskName);
    return {
      title,
      description: taskConfig?.description || `Benchmark results for ${title}.`,
      primaryMetric: taskConfig?.primary_metric || metrics[0] || '',
      metrics,
    };
  }, [taskName, taskConfig, results]);

  // Sort direction comes from Metric.higher_is_better, not a hardcoded list of
  // metric names, so a new metric ranks the right way round.
  const higherIsBetter = useMemo<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    taskConfig?.metrics.forEach((m) => {
      map[m.name] = m.higher_is_better;
    });
    results.forEach((r) => {
      if (!(r.metric.name in map)) map[r.metric.name] = r.metric.higher_is_better;
    });
    return map;
  }, [taskConfig, results]);

  useEffect(() => {
    let cancelled = false;
    async function loadConfig() {
      try {
        const configs = await api.getTaskConfigs();
        if (!cancelled) setTaskConfig(configs.find((c) => c.name === taskName) ?? null);
      } catch {
        if (!cancelled) setTaskConfig(null);
      } finally {
        if (!cancelled) setConfigLoaded(true);
      }
    }
    loadConfig();
    return () => {
      cancelled = true;
    };
  }, [taskName]);

  useEffect(() => {
    async function loadTaskResults() {
      if (!taskName) return;
      try {
        setLoading(true);
        setError(null);
        const res = await api.getResults({ task: taskName });
        setResults(res);

        const availableDatasets = Array.from(new Set(res.map((r) => r.dataset.name)));
        if (availableDatasets.length > 0) {
          setSelectedDataset(availableDatasets[0]);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load task benchmarks.');
      } finally {
        setLoading(false);
      }
    }
    loadTaskResults();
  }, [taskName]);

  const datasets = useMemo(() => {
    return Array.from(new Set(results.map((r) => r.dataset.name)));
  }, [results]);

  type Row = Record<string, string | number | null>;

  const tableData = useMemo<Row[]>(() => {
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

    const rows: Row[] = Object.entries(modelGroups).map(([mName, scores]) => ({
      model_name: mName,
      horizon: modelDetails[mName]?.horizon || null,
      lookback: modelDetails[mName]?.lookback || null,
      ...scores
    }));

    const primary = meta.primaryMetric;
    const isHigherBetter = higherIsBetter[primary] ?? false;

    rows.sort((a, b) => {
      const aVal = a[primary];
      const bVal = b[primary];

      if (typeof aVal !== 'number' && typeof bVal !== 'number') return 0;
      if (typeof aVal !== 'number') return 1;
      if (typeof bVal !== 'number') return -1;

      return isHigherBetter ? bVal - aVal : aVal - bVal;
    });

    return rows.map((row, idx) => ({
      rank: idx + 1,
      ...row
    }));
  }, [results, selectedDataset, meta, higherIsBetter]);

  const columns = useMemo(() => {
    if (!meta) return [];

    const cols: Column<Row>[] = [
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
            {(item.horizon || item.lookback) && (
              <span className="text-[10px] text-[var(--muted)] mt-0.5">
                {item.horizon && `horizon: ${item.horizon}`}
                {item.horizon && item.lookback && ' | '}
                {item.lookback && `lookback: ${item.lookback || '-'}`}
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
            {item[metric] !== undefined && item[metric] !== null ? Number(item[metric]).toFixed(3) : '-'}
          </span>
        )
      });
    });

    return cols;
  }, [meta]);

  // Do not call a task unknown until both /tasks/config and /results have
  // answered, otherwise an unconfigured task flashes "Task Not Found" first.
  if (!meta && (!configLoaded || loading)) {
    return (
      <div className="flex items-center justify-center py-16 text-sm text-[var(--muted)]">
        Loading task…
      </div>
    );
  }

  if (!meta) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-10 w-10 text-[var(--destructive)] mb-4" />
        <h2 className="text-lg font-semibold">Task Not Found</h2>
        <p className="text-[var(--muted)] mt-2 text-sm">The task &ldquo;{taskName}&rdquo; is not registered on this platform.</p>
        <Link href="/leaderboard" className="mt-6 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity">
          Back to Leaderboard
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
        <Link href="/leaderboard" className="inline-flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--text)] transition-all btn-interactive">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Leaderboard</span>
        </Link>

        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Layers className="h-5 w-5" style={{ color: taskTheme(taskName).hex }} />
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
              itemsPerPage={50}
            />
          </div>
        )}
      </div>
    </div>
  );
}
