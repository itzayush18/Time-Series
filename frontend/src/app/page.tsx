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
  Calendar,
  AlertCircle
} from 'lucide-react';

const TASK_DISPLAY_NAMES: Record<string, string> = {
  long_term_forecasting: 'Long-Term Forecasting',
  short_term_forecasting: 'Short-Term Forecasting',
  imputation: 'Imputation',
  classification: 'Classification',
  anomaly_detection: 'Anomaly Detection'
};

const TASK_COLORS: Record<string, {
  bg: string;
  border: string;
  glow: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  buttonHover: string;
  topStrip: string;
}> = {
  long_term_forecasting: {
    bg: 'bg-blue-500/[0.08]',
    border: 'border-2 border-blue-500/40',
    glow: 'glow-blue',
    badgeBg: 'bg-blue-600',
    badgeText: 'text-white',
    badgeBorder: 'border-transparent',
    buttonHover: 'border-blue-500/50 text-blue-400 hover:bg-blue-600 hover:text-white hover:border-transparent',
    topStrip: 'bg-blue-500'
  },
  short_term_forecasting: {
    bg: 'bg-emerald-500/[0.08]',
    border: 'border-2 border-emerald-500/40',
    glow: 'glow-success',
    badgeBg: 'bg-emerald-600',
    badgeText: 'text-white',
    badgeBorder: 'border-transparent',
    buttonHover: 'border-emerald-500/50 text-emerald-400 hover:bg-emerald-600 hover:text-white hover:border-transparent',
    topStrip: 'bg-emerald-500'
  },
  imputation: {
    bg: 'bg-amber-500/[0.08]',
    border: 'border-2 border-amber-500/40',
    glow: 'glow-amber',
    badgeBg: 'bg-amber-600',
    badgeText: 'text-white',
    badgeBorder: 'border-transparent',
    buttonHover: 'border-amber-500/50 text-amber-400 hover:bg-amber-600 hover:text-white hover:border-transparent',
    topStrip: 'bg-amber-500'
  },
  classification: {
    bg: 'bg-purple-500/[0.08]',
    border: 'border-2 border-purple-500/40',
    glow: 'glow-purple',
    badgeBg: 'bg-purple-600',
    badgeText: 'text-white',
    badgeBorder: 'border-transparent',
    buttonHover: 'border-purple-500/50 text-purple-400 hover:bg-purple-600 hover:text-white hover:border-transparent',
    topStrip: 'bg-purple-500'
  },
  anomaly_detection: {
    bg: 'bg-rose-500/[0.08]',
    border: 'border-2 border-rose-500/40',
    glow: 'glow-rose',
    badgeBg: 'bg-rose-600',
    badgeText: 'text-white',
    badgeBorder: 'border-transparent',
    buttonHover: 'border-rose-500/50 text-rose-400 hover:bg-rose-600 hover:text-white hover:border-transparent',
    topStrip: 'bg-rose-500'
  }
};

const DEFAULT_COLOR = {
  bg: 'bg-card',
  border: 'border-2 border-border/80',
  glow: 'glow-primary',
  badgeBg: 'bg-primary',
  badgeText: 'text-white',
  badgeBorder: 'border-transparent',
  buttonHover: 'border-primary/50 text-primary-foreground hover:bg-primary hover:text-white',
  topStrip: 'bg-primary'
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

  // Compute Task Pie Chart Data
  const pieChartData = React.useMemo(() => {
    return tasks.map((t) => ({
      name: TASK_DISPLAY_NAMES[t.task_name] || t.task_name,
      value: t.model_count + t.dataset_count || 1 // fallback if 0
    }));
  }, [tasks]);

  // Extract scores for Histogram
  const scoresData = React.useMemo(() => {
    return leaderboard.map((l) => l.overall_score);
  }, [leaderboard]);

  if (loading) {
    return (
      <div className="space-y-8">
        {/* Header Loading */}
        <div className="animate-pulse space-y-2">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-4 bg-muted rounded w-1/3"></div>
        </div>

        {/* Stats Grid Loading */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-32 bg-card border border-border rounded-xl animate-pulse"></div>
          ))}
        </div>

        {/* Task Cards Loading */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-56 bg-card border border-border rounded-xl animate-pulse"></div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
        <h2 className="text-xl font-bold text-foreground">Error Loading Platform</h2>
        <p className="text-muted-foreground mt-2 max-w-md">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Title */}
      <div>
        <h1 className="text-3.5xl font-black tracking-tight bg-gradient-to-r from-foreground via-foreground/90 to-primary bg-clip-text text-transparent">
          Time Series Leaderboard
        </h1>
        <p className="text-muted-foreground mt-2 text-sm max-w-2xl leading-relaxed">
          An open research platform evaluating advanced time-series forecasting, imputation, classification, and anomaly detection models.
        </p>
      </div>

      {/* Global summary stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-card border border-border/80 rounded-2xl p-6 flex items-center justify-between shadow-md hover-glow glow-primary">
          <div>
            <span className="text-[10px] text-muted-foreground uppercase font-black tracking-wider">Total Active Models</span>
            <h2 className="text-3xl font-black mt-1.5 text-foreground">{stats.modelsCount}</h2>
            <p className="text-[10px] text-primary/80 font-bold mt-1.5">TimesNet, PatchTST, DLinear...</p>
          </div>
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500 border border-blue-500/10">
            <Layers className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-6 flex items-center justify-between shadow-md hover-glow glow-success">
          <div>
            <span className="text-[10px] text-muted-foreground uppercase font-black tracking-wider">Registered Datasets</span>
            <h2 className="text-3xl font-black mt-1.5 text-foreground">{stats.datasetsCount}</h2>
            <p className="text-[10px] text-emerald-500 font-bold mt-1.5">ETTh1, Weather, ECL...</p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500 border border-emerald-500/10">
            <Database className="h-5.5 w-5.5" />
          </div>
        </div>

        <div className="bg-card border border-border/80 rounded-2xl p-6 flex items-center justify-between shadow-md hover-glow glow-purple">
          <div>
            <span className="text-[10px] text-muted-foreground uppercase font-black tracking-wider">Benchmark Results</span>
            <h2 className="text-3xl font-black mt-1.5 text-foreground">{stats.resultsCount}</h2>
            <p className="text-[10px] text-violet-400 font-bold mt-1.5">Directly seeded from database</p>
          </div>
          <div className="p-3 rounded-xl bg-purple-500/10 text-purple-500 border border-purple-500/10">
            <TrendingUp className="h-5.5 w-5.5" />
          </div>
        </div>
      </div>

      {/* Task Cards Grid */}
      <div>
        <h3 className="text-lg font-black text-foreground mb-5 tracking-tight">Benchmark Tasks</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tasks.map((task) => {
            const taskLabel = TASK_DISPLAY_NAMES[task.task_name] || task.task_name;
            const colors = TASK_COLORS[task.task_name] || DEFAULT_COLOR;
            return (
              <div
                key={task.task_name}
                className={`${colors.bg} border ${colors.border} rounded-2xl p-6 pt-7 flex flex-col justify-between shadow-md hover-glow ${colors.glow} relative overflow-hidden`}
              >
                <div className={`absolute top-0 left-0 w-full h-1.5 ${colors.topStrip}`} />
                
                <div>
                  <div className="flex items-center justify-between mb-3.5">
                    <h4 className="font-black text-base text-foreground truncate pr-2">{taskLabel}</h4>
                    <span className={`text-[9px] font-black px-2.5 py-0.5 rounded-lg ${colors.badgeBg} ${colors.badgeText} border ${colors.badgeBorder} uppercase tracking-widest`}>
                      {task.primary_metric}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2 min-h-[2rem] leading-relaxed">
                    {task.description || 'No description available.'}
                  </p>

                  <div className="grid grid-cols-2 gap-4 border-t border-border/50 mt-5 pt-4.5 text-xs">
                    <div>
                      <span className="text-muted-foreground font-semibold block mb-0.5">Active Models</span>
                      <span className="text-sm font-black text-foreground">{task.model_count} models</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground font-semibold block mb-0.5">Datasets</span>
                      <span className="text-sm font-black text-foreground">{task.dataset_count} datasets</span>
                    </div>
                  </div>
                </div>

                <div className="mt-6">
                  <Link
                    href={`/leaderboard/${task.task_name}`}
                    className={`flex items-center justify-center gap-1.5 w-full rounded-xl bg-secondary text-secondary-foreground ${colors.buttonHover} border border-border/55 py-2.5 text-xs font-bold tracking-wide transition-all duration-200 cursor-pointer shadow-sm`}
                  >
                    <span>View Leaderboard</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Visual Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4">
        {/* Pie Chart Card */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <h3 className="text-base font-bold text-foreground mb-4">Benchmark Task Share</h3>
          <p className="text-xs text-muted-foreground mb-4">
            Percentage representation of active model/dataset combinations evaluated per task.
          </p>
          <TaskDistributionPieChart data={pieChartData} />
        </div>

        {/* Histogram Card */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm">
          <h3 className="text-base font-bold text-foreground mb-4">Overall Score Density</h3>
          <p className="text-xs text-muted-foreground mb-4">
            Distribution showing the range of aggregated overall scores (0 - 100) across evaluated models.
          </p>
          {scoresData.length > 0 ? (
            <OverallScoreDistributionHistogram scores={scoresData} />
          ) : (
            <div className="h-80 flex items-center justify-center text-sm text-muted-foreground">
              No scoring data available
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
