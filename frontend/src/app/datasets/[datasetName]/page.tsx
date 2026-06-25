'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, DatasetDetail, LeaderboardEntry } from '@/services/api';
import Table, { Column } from '@/components/Table';
import { AlertCircle, ArrowLeft, Database, Info, Layers, Tag } from 'lucide-react';

export default function DatasetDetails() {
  const params = useParams();
  const datasetName = params.datasetName as string;

  const [details, setDetails] = useState<DatasetDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadDatasetDetails() {
      try {
        setLoading(true);
        setError(null);
        const res = await api.getDatasetDetails(datasetName);
        setDetails(res);
      } catch (err: any) {
        setError(err.message || 'Failed to load dataset details.');
      } finally {
        setLoading(false);
      }
    }
    loadDatasetDetails();
  }, [datasetName]);

  const columns: Column<LeaderboardEntry>[] = [
    {
      key: 'rank',
      label: 'Rank',
      sortable: true,
      align: 'center',
      render: (item, index) => (
        <span className="text-muted-foreground font-semibold">#{index + 1}</span>
      )
    },
    {
      key: 'model_name',
      label: 'Model Name',
      sortable: true,
      render: (item) => (
        <Link href={`/models/${item.model_name}`} className="font-bold text-blue-500 hover:underline">
          {item.model_name}
        </Link>
      )
    },
    {
      key: 'score',
      label: 'Raw Value',
      sortable: true,
      render: (item) => <span className="font-mono font-bold">{item.score.toFixed(4)}</span>
    },
    {
      key: 'prediction_horizon',
      label: 'Prediction Horizon',
      sortable: true,
      render: (item) => item.prediction_horizon !== null ? item.prediction_horizon : '-'
    },
    {
      key: 'lookback_window',
      label: 'Lookback Window',
      sortable: true,
      render: (item) => item.lookback_window !== null ? item.lookback_window : '-'
    }
  ];

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="bg-card border border-border rounded-xl p-8 h-48"></div>
        <div className="bg-card border border-border rounded-xl h-80"></div>
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-bold text-foreground">Dataset Profile Not Found</h2>
        <p className="text-muted-foreground mt-2 max-w-sm">The dataset &ldquo;{datasetName}&rdquo; could not be loaded from backend.</p>
        <Link href="/" className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const { dataset, supported_models, leaderboard } = details;

  return (
    <div className="space-y-8">
      {/* Navigation */}
      <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Dashboard</span>
      </Link>

      {/* Dataset Profile Header Card */}
      <div className="bg-card border border-border rounded-xl p-6 md:p-8 shadow-sm flex flex-col md:flex-row justify-between gap-6 hover-glow transition-all">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-black text-foreground">{dataset.name}</h1>
            <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary text-secondary-foreground text-xs font-semibold border border-border">
              <Tag className="h-3 w-3" />
              <span>{dataset.domain}</span>
            </span>
          </div>

          <p className="text-sm text-muted-foreground max-w-3xl leading-relaxed">
            {dataset.description || 'No description available for this dataset.'}
          </p>

          {/* Dataset properties grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 border-t border-border pt-4 mt-4">
            <div>
              <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Domain Type</span>
              <span className="text-sm font-bold text-foreground mt-0.5 block">{dataset.domain}</span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Sampling Frequency</span>
              <span className="text-sm font-bold text-foreground mt-0.5 block">{dataset.frequency}</span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Total Variables</span>
              <span className="text-sm font-bold text-foreground mt-0.5 block">{dataset.variables_count} variables</span>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Time Series Count</span>
              <span className="text-sm font-bold text-foreground mt-0.5 block">{dataset.time_series_count} records</span>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Supported Models & Localized results table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Supported Models sidebar list */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
            <h3 className="text-base font-bold text-foreground mb-4 flex items-center gap-2">
              <Layers className="h-4.5 w-4.5 text-primary" />
              <span>Supported Models</span>
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              Machine learning models that have evaluated benchmark submissions on this dataset.
            </p>
            <div className="flex flex-col gap-1.5">
              {supported_models.length === 0 ? (
                <span className="text-xs text-muted-foreground">No models have tested on this dataset.</span>
              ) : (
                supported_models.map((model) => (
                  <Link
                    key={model}
                    href={`/models/${model}`}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-background border border-border text-sm font-semibold hover:border-primary/40 hover:text-primary transition-all"
                  >
                    <span>{model}</span>
                    <ArrowLeft className="h-4 w-4 rotate-180 text-muted-foreground" />
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Localized Results Table */}
        <div className="lg:col-span-2 space-y-3">
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <Database className="h-4.5 w-4.5 text-primary" />
            <span>Benchmark Results List</span>
          </h3>
          <Table
            columns={columns}
            data={leaderboard}
            searchKeys={['model_name']}
            searchPlaceholder="Search model name..."
            exportFileName={`ts-dataset-leaderboard-${datasetName}`}
            itemsPerPage={10}
          />
        </div>

      </div>
    </div>
  );
}
