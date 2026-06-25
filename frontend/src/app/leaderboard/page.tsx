'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api, OverallLeaderboardEntry } from '@/services/api';
import Table, { Column } from '@/components/Table';
import { ModelComparisonBarChart } from '@/components/Charts';
import { AlertCircle, TrendingUp } from 'lucide-react';

export default function OverallLeaderboard() {
  const [data, setData] = useState<OverallLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadLeaderboard() {
      try {
        setLoading(true);
        setError(null);
        const res = await api.getOverallLeaderboard();
        setData(res);
      } catch (err: any) {
        setError(err.message || 'Failed to load overall leaderboard data.');
      } finally {
        setLoading(false);
      }
    }
    loadLeaderboard();
  }, []);

  const columns: Column<OverallLeaderboardEntry>[] = [
    {
      key: 'rank',
      label: 'Rank',
      sortable: true,
      align: 'center',
      render: (item) => (
        <span className={`inline-flex items-center justify-center h-7 w-7 rounded-md text-xs font-bold ${
          item.rank === 1 ? 'bg-amber-500/15 text-amber-400' :
          item.rank === 2 ? 'bg-slate-400/15 text-slate-300' :
          item.rank === 3 ? 'bg-orange-600/15 text-orange-500' :
          'bg-[var(--line)]/50 text-[var(--muted)]'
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
        <Link href={`/models/${item.model_name}`} className="font-medium text-[var(--accent)] hover:underline">
          {item.model_name}
        </Link>
      )
    },
    {
      key: 'long_term',
      label: 'Long-Term (MSE)',
      sortable: true,
      render: (item) => item.long_term !== null ? item.long_term.toFixed(3) : <span className="text-[var(--muted)]">-</span>
    },
    {
      key: 'short_term',
      label: 'Short-Term (SMAPE)',
      sortable: true,
      render: (item) => item.short_term !== null ? item.short_term.toFixed(3) : <span className="text-[var(--muted)]">-</span>
    },
    {
      key: 'imputation',
      label: 'Imputation (MSE)',
      sortable: true,
      render: (item) => item.imputation !== null ? item.imputation.toFixed(3) : <span className="text-[var(--muted)]">-</span>
    },
    {
      key: 'classification',
      label: 'Classification (Acc)',
      sortable: true,
      render: (item) => item.classification !== null ? item.classification.toFixed(3) : <span className="text-[var(--muted)]">-</span>
    },
    {
      key: 'anomaly_detection',
      label: 'Anomaly (F1)',
      sortable: true,
      render: (item) => item.anomaly_detection !== null ? item.anomaly_detection.toFixed(3) : <span className="text-[var(--muted)]">-</span>
    },
    {
      key: 'overall_score',
      label: 'Overall Score',
      sortable: true,
      align: 'right',
      render: (item) => (
        <span className="font-bold">
          {item.overall_score.toFixed(1)}
        </span>
      )
    }
  ];

  const barChartData = React.useMemo(() => {
    return data.map((item) => ({
      model: item.model_name,
      score: item.overall_score
    }));
  }, [data]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-10 w-10 text-[var(--destructive)] mb-4" />
        <h2 className="text-lg font-semibold">Error Loading Leaderboard</h2>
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
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-[var(--accent)]" />
          <span>Overall Model Leaderboard</span>
        </h1>
        <p className="text-[var(--muted)] mt-1 text-sm">
          Multi-task ranking across all evaluated benchmarks. Scores normalized to a 100-point index.
        </p>
      </div>

      {!loading && barChartData.length > 0 && (
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5">
          <h3 className="text-sm font-bold mb-1">Score Comparison</h3>
          <p className="text-xs text-[var(--muted)] mb-4">
            Normalized benchmark index across models.
          </p>
          <ModelComparisonBarChart data={barChartData} />
        </div>
      )}

      <div>
        <h3 className="text-sm font-bold mb-3">Rankings</h3>
        <Table
          columns={columns}
          data={data}
          loading={loading}
          searchPlaceholder="Search model name..."
          searchKeys={['model_name']}
          exportFileName="ts-overall-leaderboard"
          itemsPerPage={10}
        />
      </div>
    </div>
  );
}
