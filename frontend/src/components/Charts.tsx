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
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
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

export function MetricComparisonRadarChart({
  data,
  models
}: {
  data: { task: string; [key: string]: string | number }[];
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
