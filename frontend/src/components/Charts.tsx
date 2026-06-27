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

const COLORS = ['#60a5fa', '#34d399', '#fbbf24', '#a78bfa', '#fb7185', '#60a5fa'];

const tooltipStyle = {
  backgroundColor: 'var(--surface)',
  borderColor: 'var(--line)',
  borderRadius: '6px',
  color: 'var(--text)',
  fontSize: '12px',
  border: '1px solid var(--line)'
};

export function ModelComparisonBarChart({ data }: { data: { model: string; score: number }[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" opacity={0.5} />
           <XAxis dataKey="model" stroke="var(--muted)" fontSize={12} />
           <YAxis stroke="var(--muted)" fontSize={12} domain={[0, 100]} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="score" fill="#3b82f6" radius={[3, 3, 0, 0]}>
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
  'Long-Term Forecasting': '#60a5fa',
  'Short-Term Forecasting': '#34d399',
  'Imputation': '#fbbf24',
  'Classification': '#a78bfa',
  'Anomaly Detection': '#fb7185',
};

export function TaskDistributionPieChart({ data }: { data: { name: string; value: number }[] }) {
  return (
    <div className="h-72 w-full flex items-center justify-center">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={55}
            outerRadius={85}
            paddingAngle={4}
            dataKey="value"
          >
            {data.map((entry, index) => {
              const fillColor = TASK_COLOR_MAP[entry.name] || COLORS[index % COLORS.length];
              return <Cell key={`cell-${index}`} fill={fillColor} />;
            })}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend formatter={(value) => <span className="text-xs" style={{ color: 'var(--text)' }}>{value}</span>} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MetricComparisonRadarChart({
  data,
  models
}: {
  data: { task: string; [key: string]: any }[];
  models: string[];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
          <PolarGrid stroke="var(--line)" opacity={0.5} />
           <PolarAngleAxis dataKey="task" stroke="var(--muted)" fontSize={11} />
           <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="var(--muted)" fontSize={10} />
          {models.map((model, index) => (
            <Radar
              key={model}
              name={model}
              dataKey={model}
              stroke={COLORS[index % COLORS.length]}
              fill={COLORS[index % COLORS.length]}
              fillOpacity={0.15}
            />
          ))}
          <Tooltip contentStyle={tooltipStyle} />
          <Legend formatter={(value) => <span className="text-xs" style={{ color: 'var(--text)' }}>{value}</span>} />
         </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LeaderboardTrendLineChart({
  data,
  models
}: {
  data: { date: string; [key: string]: any }[];
  models: string[];
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 20, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" opacity={0.5} />
           <XAxis dataKey="date" stroke="var(--muted)" fontSize={12} />
           <YAxis stroke="var(--muted)" fontSize={12} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend formatter={(value) => <span className="text-xs" style={{ color: 'var(--text)' }}>{value}</span>} />
           {models.map((model, index) => (
             <Line
              key={model}
              type="monotone"
              dataKey={model}
              stroke={COLORS[index % COLORS.length]}
              strokeWidth={2}
              activeDot={{ r: 5 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function OverallScoreDistributionHistogram({ scores }: { scores: number[] }) {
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
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={binsData} margin={{ top: 20, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" opacity={0.5} />
           <XAxis dataKey="range" stroke="var(--muted)" fontSize={12} />
           <YAxis stroke="var(--muted)" fontSize={12} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} />
          <Bar dataKey="count" fill="#60a5fa" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DatasetPerformanceHeatmap({
  models,
  datasets,
  values
}: {
  models: string[];
  datasets: string[];
  values: Record<string, Record<string, number>>;
}) {
  return (
    <div className="w-full overflow-x-auto p-4 bg-[var(--surface)] border border-[var(--line)] rounded-lg">
      <div className="min-w-[500px]">
        <div className="grid grid-cols-[150px_1fr] border-b border-[var(--line)] pb-2 mb-2 font-medium text-xs">
          <div className="text-[var(--muted)]">Model / Dataset</div>
          <div className="grid" style={{ gridTemplateColumns: `repeat(${datasets.length}, minmax(0, 1fr))` }}>
            {datasets.map((dataset) => (
              <div key={dataset} className="text-center text-[var(--muted)]">{dataset}</div>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          {models.map((model) => (
            <div key={model} className="grid grid-cols-[150px_1fr] items-center text-xs">
              <div className="font-medium text-[var(--text)] truncate pr-2">{model}</div>
              <div className="grid gap-1 h-9" style={{ gridTemplateColumns: `repeat(${datasets.length}, minmax(0, 1fr))` }}>
                {datasets.map((dataset) => {
                  const val = values[model]?.[dataset];
                  const hasVal = val !== undefined;
                  const opacity = hasVal ? Math.min(0.85, Math.max(0.1, val)) : 0;
                  const displayScore = hasVal ? (val * 100).toFixed(1) : '-';

                  return (
                    <div
                      key={dataset}
                      className="flex items-center justify-center rounded font-medium text-[10px] border"
                      style={{
                        backgroundColor: hasVal ? `rgba(96, 165, 250, ${opacity})` : 'rgba(113, 113, 122, 0.1)',
                        borderColor: hasVal ? `rgba(96, 165, 250, ${opacity + 0.1})` : 'var(--line)',
                        color: hasVal && opacity > 0.5 ? '#ffffff' : 'var(--text)'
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

        <div className="flex items-center justify-end gap-2 mt-3 text-[10px] text-[var(--muted)]">
          <span>Lower</span>
            <div className="flex gap-0.5">
             <div className="h-2.5 w-3 rounded" style={{ backgroundColor: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.2)' }} />
             <div className="h-2.5 w-3 rounded" style={{ backgroundColor: 'rgba(96,165,250,0.3)', border: '1px solid rgba(96,165,250,0.4)' }} />
             <div className="h-2.5 w-3 rounded" style={{ backgroundColor: 'rgba(96,165,250,0.5)', border: '1px solid rgba(96,165,250,0.6)' }} />
             <div className="h-2.5 w-3 rounded" style={{ backgroundColor: 'rgba(96,165,250,0.7)', border: '1px solid rgba(96,165,250,0.8)' }} />
             <div className="h-2.5 w-3 rounded" style={{ backgroundColor: 'rgba(96,165,250,0.9)', border: '1px solid rgba(96,165,250,1.0)' }} />
           </div>
          <span>Higher</span>
        </div>
      </div>
    </div>
  );
}
