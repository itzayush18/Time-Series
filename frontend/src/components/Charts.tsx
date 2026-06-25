'use client';

import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  LineChart,
  Line
} from 'recharts';

// Global Chart Color Palette
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#3b82f6'];

// 1. Model Comparison Bar Chart
export function ModelComparisonBarChart({ data }: { data: { model: string; score: number }[] }) {
  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
          <XAxis dataKey="model" stroke="var(--muted-foreground)" fontSize={12} />
          <YAxis stroke="var(--muted-foreground)" fontSize={12} domain={[0, 100]} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              borderRadius: '8px',
              color: 'var(--foreground)'
            }}
          />
          <Bar dataKey="score" fill="#3b82f6" radius={[4, 4, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const TASK_COLOR_MAP: Record<string, string> = {
  'Long-Term Forecasting': '#3b82f6',
  'Short-Term Forecasting': '#10b981',
  'Imputation': '#f59e0b',
  'Classification': '#8b5cf6',
  'Anomaly Detection': '#f43f5e',
};

// 2. Task Distribution Pie Chart
export function TaskDistributionPieChart({ data }: { data: { name: string; value: number }[] }) {
  return (
    <div className="h-80 w-full flex items-center justify-center">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={90}
            paddingAngle={5}
            dataKey="value"
          >
            {data.map((entry, index) => {
              const fillColor = TASK_COLOR_MAP[entry.name] || COLORS[index % COLORS.length];
              return <Cell key={`cell-${index}`} fill={fillColor} />;
            })}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              borderRadius: '8px',
              color: 'var(--foreground)'
            }}
          />
          <Legend formatter={(value) => <span className="text-sm text-foreground">{value}</span>} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

// 3. Metric Comparison Radar Chart
export function MetricComparisonRadarChart({
  data,
  models
}: {
  data: { task: string; [key: string]: any }[];
  models: string[];
}) {
  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
          <PolarGrid stroke="var(--border)" opacity={0.5} />
          <PolarAngleAxis dataKey="task" stroke="var(--muted-foreground)" fontSize={11} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="var(--muted-foreground)" fontSize={10} />
          {models.map((model, index) => (
            <Radar
              key={model}
              name={model}
              dataKey={model}
              stroke={COLORS[index % COLORS.length]}
              fill={COLORS[index % COLORS.length]}
              fillOpacity={0.2}
            />
          ))}
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              borderRadius: '8px',
              color: 'var(--foreground)'
            }}
          />
          <Legend formatter={(value) => <span className="text-xs text-foreground">{value}</span>} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 4. Leaderboard Trend Line Chart
export function LeaderboardTrendLineChart({
  data,
  models
}: {
  data: { date: string; [key: string]: any }[];
  models: string[];
}) {
  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
          <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={12} />
          <YAxis stroke="var(--muted-foreground)" fontSize={12} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              borderRadius: '8px',
              color: 'var(--foreground)'
            }}
          />
          <Legend formatter={(value) => <span className="text-xs text-foreground">{value}</span>} />
          {models.map((model, index) => (
            <Line
              key={model}
              type="monotone"
              dataKey={model}
              stroke={COLORS[index % COLORS.length]}
              strokeWidth={2}
              activeDot={{ r: 6 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// 5. Overall Score Distribution Histogram
export function OverallScoreDistributionHistogram({ scores }: { scores: number[] }) {
  // Compute histogram bins (e.g. [70-75, 75-80, 80-85, 85-90, 90-95, 95-100])
  const binsData = React.useMemo(() => {
    const bins = [
      { range: '0-50', count: 0 },
      { range: '50-60', count: 0 },
      { range: '60-70', count: 0 },
      { range: '70-80', count: 0 },
      { range: '80-90', count: 0 },
      { range: '90-100', count: 0 }
    ];

    scores.forEach((score) => {
      if (score >= 90) bins[5].count++;
      else if (score >= 80) bins[4].count++;
      else if (score >= 70) bins[3].count++;
      else if (score >= 60) bins[2].count++;
      else if (score >= 50) bins[1].count++;
      else bins[0].count++;
    });

    return bins;
  }, [scores]);

  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={binsData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.3} />
          <XAxis dataKey="range" stroke="var(--muted-foreground)" fontSize={12} />
          <YAxis stroke="var(--muted-foreground)" fontSize={12} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              borderRadius: '8px',
              color: 'var(--foreground)'
            }}
          />
          <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// 6. Dataset Performance Heatmap (Custom React CSS Grid component)
// Models as rows, datasets as columns, grid cells colored by value.
export function DatasetPerformanceHeatmap({
  models,
  datasets,
  values
}: {
  models: string[];
  datasets: string[];
  values: Record<string, Record<string, number>>; // values[model][dataset] = score (normalized to 0-1)
}) {
  return (
    <div className="w-full overflow-x-auto p-4 bg-card border border-border rounded-xl">
      <div className="min-w-[500px]">
        {/* Heatmap Header */}
        <div className="grid grid-cols-[150px_1fr] border-b border-border pb-2 mb-2 font-semibold text-sm">
          <div className="text-muted-foreground">Model / Dataset</div>
          <div className="grid" style={{ gridTemplateColumns: `repeat(${datasets.length}, minmax(0, 1fr))` }}>
            {datasets.map((dataset) => (
              <div key={dataset} className="text-center text-muted-foreground">
                {dataset}
              </div>
            ))}
          </div>
        </div>

        {/* Heatmap Rows */}
        <div className="space-y-1.5">
          {models.map((model) => (
            <div key={model} className="grid grid-cols-[150px_1fr] items-center text-sm">
              <div className="font-semibold text-foreground truncate pr-2">{model}</div>
              <div className="grid gap-1.5 h-10" style={{ gridTemplateColumns: `repeat(${datasets.length}, minmax(0, 1fr))` }}>
                {datasets.map((dataset) => {
                  const val = values[model]?.[dataset];
                  const hasVal = val !== undefined;
                  
                  // Heatmap shade calculation
                  const opacity = hasVal ? Math.min(0.9, Math.max(0.1, val)) : 0;
                  const displayScore = hasVal ? (val * 100).toFixed(1) : '-';

                  return (
                    <div
                      key={dataset}
                      className="flex items-center justify-center rounded font-medium transition-all hover:scale-102 border"
                      style={{
                        backgroundColor: hasVal ? `rgba(59, 130, 246, ${opacity})` : 'rgba(30, 41, 59, 0.2)',
                        borderColor: hasVal ? `rgba(59, 130, 246, ${opacity + 0.1})` : 'var(--border)',
                        color: hasVal && opacity > 0.5 ? '#ffffff' : 'var(--foreground)'
                      }}
                      title={`${model} on ${dataset}: ${displayScore}%`}
                    >
                      {displayScore}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Heatmap Legend */}
        <div className="flex items-center justify-end gap-2 mt-4 text-xs text-muted-foreground">
          <span>Lower Performance</span>
          <div className="flex gap-0.5">
            <div className="h-3 w-4 rounded bg-blue-500/10 border border-blue-500/20" />
            <div className="h-3 w-4 rounded bg-blue-500/30 border border-blue-500/40" />
            <div className="h-3 w-4 rounded bg-blue-500/50 border border-blue-500/60" />
            <div className="h-3 w-4 rounded bg-blue-500/70 border border-blue-500/80" />
            <div className="h-3 w-4 rounded bg-blue-500/90 border border-blue-500/100" />
          </div>
          <span>Higher Performance</span>
        </div>
      </div>
    </div>
  );
}
