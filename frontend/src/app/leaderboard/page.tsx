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
      label: 'Model',
      sortable: true,
      render: (item) => (
        <Link href={`/models/${item.model_name}`} className="font-bold text-blue-500 hover:underline">
          {item.model_name}
        </Link>
      )
    },
    {
      key: 'long_term',
      label: 'Long-Term (MSE ↓)',
      sortable: true,
      render: (item) => item.long_term !== null ? item.long_term.toFixed(3) : <span className="text-muted-foreground">-</span>
    },
    {
      key: 'short_term',
      label: 'Short-Term (SMAPE ↓)',
      sortable: true,
      render: (item) => item.short_term !== null ? item.short_term.toFixed(3) : <span className="text-muted-foreground">-</span>
    },
    {
      key: 'imputation',
      label: 'Imputation (MSE ↓)',
      sortable: true,
      render: (item) => item.imputation !== null ? item.imputation.toFixed(3) : <span className="text-muted-foreground">-</span>
    },
    {
      key: 'classification',
      label: 'Classification (Acc ↑)',
      sortable: true,
      render: (item) => item.classification !== null ? item.classification.toFixed(3) : <span className="text-muted-foreground">-</span>
    },
    {
      key: 'anomaly_detection',
      label: 'Anomaly (F1 ↑)',
      sortable: true,
      render: (item) => item.anomaly_detection !== null ? item.anomaly_detection.toFixed(3) : <span className="text-muted-foreground">-</span>
    },
    {
      key: 'overall_score',
      label: 'Overall Score (100-Scale)',
      sortable: true,
      align: 'right',
      render: (item) => (
        <span className="font-black text-foreground pr-2">
          {item.overall_score.toFixed(1)}
        </span>
      )
    }
  ];

  // Convert to bar chart model structure
  const barChartData = React.useMemo(() => {
    return data.map((item) => ({
      model: item.model_name,
      score: item.overall_score
    }));
  }, [data]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-bold text-foreground">Error Loading Leaderboard</h2>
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
      {/* Title block */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-primary" />
            <span>Overall Model Leaderboard</span>
          </h1>
          <p className="text-muted-foreground mt-1 text-sm max-w-2xl">
            A comprehensive, multi-task ranking compiling performance indexes across all evaluated benchmarks. Scores are normalized to a 100-point index where higher is better.
          </p>
        </div>
      </div>

      {/* Score Comparison chart */}
      {!loading && barChartData.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <h3 className="text-base font-bold text-foreground mb-4">Overall Score Comparison</h3>
          <p className="text-xs text-muted-foreground mb-6">
            Aggregate normalized benchmark index of models calculated by averaging normalized performances.
          </p>
          <ModelComparisonBarChart data={barChartData} />
        </div>
      )}

      {/* Main Leaderboard Table */}
      <div className="space-y-3">
        <h3 className="text-base font-bold text-foreground">Rankings Table</h3>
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
