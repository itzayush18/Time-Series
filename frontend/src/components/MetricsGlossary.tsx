'use client';

import React, { useState, useMemo } from 'react';
import katex from 'katex';
import { BookOpen, HelpCircle, ArrowUp, ArrowDown, Search, TrendingUp, Clock, Layers, FileCode, AlertCircle } from 'lucide-react';

interface Variable {
  symbol: string;
  meaning: string;
}

interface MetricCardProps {
  name: string;
  fullName: string;
  formula: string;
  description: string;
  direction: 'higher' | 'lower';
  variables: Variable[];
}

function MetricCard({ name, fullName, formula, description, direction, variables }: MetricCardProps) {
  const htmlFormula = useMemo(() => {
    try {
      return katex.renderToString(formula, { displayMode: true, throwOnError: false });
    } catch (e) {
      return formula;
    }
  }, [formula]);

  const renderSymbolHtml = (sym: string) => {
    try {
      return katex.renderToString(sym, { displayMode: false, throwOnError: false });
    } catch (e) {
      return sym;
    }
  };

  return (
    <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5 flex flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-bold text-sm">{name}</h3>
            <p className="text-xs text-[var(--muted)] mt-0.5">{fullName}</p>
          </div>
          <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded border ${
            direction === 'higher'
              ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
              : 'bg-blue-500/10 text-blue-500 border-blue-500/20'
          }`}>
            {direction === 'higher' ? <ArrowUp className="h-2.5 w-2.5" /> : <ArrowDown className="h-2.5 w-2.5" />}
            <span>{direction} is better</span>
          </span>
        </div>

        <div className="bg-[var(--line)]/30 px-4 py-4 rounded-lg border border-[var(--line)]/50 min-h-[4rem] flex items-center justify-start overflow-x-auto">
          <div
            className="text-[var(--text)] text-xs sm:text-sm select-all whitespace-nowrap"
            dangerouslySetInnerHTML={{ __html: htmlFormula }}
          />
        </div>

        <p className="text-xs text-[var(--muted)] leading-relaxed">
          {description}
        </p>

        {variables.length > 0 && (
          <div className="border-t border-[var(--line)] pt-4 space-y-2">
            <span className="text-[10px] font-medium text-[var(--muted)] uppercase tracking-wider">Parameters</span>
            <div className="space-y-1.5">
              {variables.map((v, i) => (
                <div key={i} className="flex gap-2 text-xs items-start leading-normal">
                  <span
                    className="font-mono text-[var(--accent)] font-medium min-w-[2rem] shrink-0 select-none"
                    dangerouslySetInnerHTML={{ __html: renderSymbolHtml(v.symbol) }}
                  />
                  <span className="text-[var(--muted)]">{v.meaning}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 border-t border-[var(--line)] pt-3 flex items-center gap-1 text-[10px] text-[var(--muted)]">
        <HelpCircle className="h-3 w-3 text-[var(--muted)]" />
        <span>Standard benchmark metric.</span>
      </div>
    </div>
  );
}

interface MetricEntry extends MetricCardProps {
  keywords: string[];
}

const ALL_METRICS: MetricEntry[] = [
  {
    name: 'MSE',
    fullName: 'Mean Squared Error',
    formula: 'MSE = \\frac{1}{n} \\sum_{i=1}^{n} (y_i - \\hat{y}_i)^2',
    description: 'Average squared difference between predictions and actual values. Penalizes large errors heavily due to the squaring term.',
    direction: 'lower',
    keywords: ['mse', 'mean squared error', 'long term', 'long-term', 'imputation', 'forecasting', 'regression'],
    variables: [
      { symbol: 'y_i', meaning: 'Actual value at time step i' },
      { symbol: '\\hat{y}_i', meaning: 'Predicted value at time step i' },
      { symbol: 'n', meaning: 'Number of evaluation points' }
    ]
  },
  {
    name: 'MAE',
    fullName: 'Mean Absolute Error',
    formula: 'MAE = \\frac{1}{n} \\sum_{i=1}^{n} |y_i - \\hat{y}_i|',
    description: 'Average absolute difference between predictions and actuals. Treats all deviations equally regardless of direction.',
    direction: 'lower',
    keywords: ['mae', 'mean absolute error', 'long term', 'long-term', 'imputation', 'forecasting', 'regression'],
    variables: [
      { symbol: 'y_i', meaning: 'Actual value at time step i' },
      { symbol: '\\hat{y}_i', meaning: 'Predicted value at time step i' },
      { symbol: 'n', meaning: 'Number of evaluation points' }
    ]
  },
  {
    name: 'SMAPE',
    fullName: 'Symmetric Mean Absolute Percentage Error',
    formula: 'SMAPE = \\frac{200\\%}{n} \\sum_{i=1}^{n} \\frac{|y_i - \\hat{y}_i|}{|y_i| + |\\hat{y}_i|}',
    description: 'Scale-independent percentage error metric. Suitable for comparing across datasets with widely varying scales.',
    direction: 'lower',
    keywords: ['smape', 'symmetric mean absolute percentage error', 'short term', 'short-term', 'forecasting'],
    variables: [
      { symbol: 'y_i', meaning: 'Actual value at time step i' },
      { symbol: '\\hat{y}_i', meaning: 'Predicted value at time step i' },
      { symbol: 'n', meaning: 'Number of evaluation points' }
    ]
  },
  {
    name: 'MASE',
    fullName: 'Mean Absolute Scaled Error',
    formula: 'MASE = \\frac{\\sum_{i=1}^{n} |y_i - \\hat{y}_i|}{\\frac{n}{n-1} \\sum_{i=2}^{n} |y_i - y_{i-1}|}',
    description: 'Compares model MAE against a naive persistence forecast. Values below 1 indicate the model outperforms the baseline.',
    direction: 'lower',
    keywords: ['mase', 'mean absolute scaled error', 'short term', 'short-term', 'forecasting'],
    variables: [
      { symbol: 'y_i', meaning: 'Actual value at time step i' },
      { symbol: '\\hat{y}_i', meaning: 'Predicted value at time step i' },
      { symbol: 'y_{i-1}', meaning: 'Previous actual value' },
      { symbol: 'n', meaning: 'Number of evaluation points' }
    ]
  },
  {
    name: 'OWA',
    fullName: 'Overall Weighted Average',
    formula: 'OWA = \\frac{1}{2} \\left( \\frac{\\text{SMAPE}}{\\text{SMAPE}_{\\text{naive2}}} + \\frac{\\text{MASE}}{\\text{MASE}_{\\text{naive2}}} \\right)',
    description: 'M4 competition standard. Averages SMAPE and MASE relative to the Naive2 baseline. Values below 1 indicate outperformance.',
    direction: 'lower',
    keywords: ['owa', 'overall weighted average', 'short term', 'short-term', 'forecasting', 'm4'],
    variables: [
      { symbol: '\\text{SMAPE}', meaning: 'Model symmetric MAPE' },
      { symbol: '\\text{MASE}', meaning: 'Model scaled error' },
      { symbol: '\\text{SMAPE}_{\\text{naive2}}', meaning: 'Naive2 baseline SMAPE' },
      { symbol: '\\text{MASE}_{\\text{naive2}}', meaning: 'Naive2 baseline MASE' }
    ]
  },
  {
    name: 'Accuracy',
    fullName: 'Classification Accuracy',
    formula: '\\text{Accuracy} = \\frac{TP + TN}{TP + TN + FP + FN}',
    description: 'Ratio of correctly predicted instances out of total evaluations. Standard metric for classification tasks.',
    direction: 'higher',
    keywords: ['accuracy', 'classification', 'acc'],
    variables: [
      { symbol: 'TP', meaning: 'True positives' },
      { symbol: 'TN', meaning: 'True negatives' },
      { symbol: 'FP', meaning: 'False positives' },
      { symbol: 'FN', meaning: 'False negatives' }
    ]
  },
  {
    name: 'F1 Score',
    fullName: 'Balanced F-Score',
    formula: 'F_1 = 2 \\cdot \\frac{\\text{Precision} \\cdot \\text{Recall}}{\\text{Precision} + \\text{Recall}}',
    description: 'Harmonic mean of precision and recall. Balances false positives and false negatives for imbalanced anomaly detection.',
    direction: 'higher',
    keywords: ['f1', 'f1 score', 'f-score', 'anomaly detection', 'classification'],
    variables: [
      { symbol: 'F_1', meaning: 'Balanced index score (0 to 1)' },
      { symbol: '\\text{Precision}', meaning: 'TP / (TP + FP)' },
      { symbol: '\\text{Recall}', meaning: 'TP / (TP + FN)' }
    ]
  },
  {
    name: 'Precision',
    fullName: 'Positive Predictive Value',
    formula: '\\text{Precision} = \\frac{TP}{TP + FP}',
    description: 'Ratio of correctly identified positive instances out of all instances flagged as positive. Measures the accuracy of positive predictions — critical when false alarms are costly.',
    direction: 'higher',
    keywords: ['precision', 'positive predictive value', 'anomaly detection', 'classification'],
    variables: [
      { symbol: 'TP', meaning: 'True positives' },
      { symbol: 'FP', meaning: 'False positives' }
    ]
  },
  {
    name: 'Recall',
    fullName: 'Sensitivity / True Positive Rate',
    formula: '\\text{Recall} = \\frac{TP}{TP + FN}',
    description: 'Ratio of correctly identified positive instances out of all actual positives. Measures the model ability to find all relevant instances — critical when missing a positive is costly.',
    direction: 'higher',
    keywords: ['recall', 'sensitivity', 'true positive rate', 'anomaly detection', 'classification'],
    variables: [
      { symbol: 'TP', meaning: 'True positives' },
      { symbol: 'FN', meaning: 'False negatives' }
    ]
  }
];

const TASK_GROUPS = [
  {
    label: 'Long-Term Forecasting',
    icon: TrendingUp,
    colorVar: '--color-task-ltf',
    metrics: ['MSE', 'MAE']
  },
  {
    label: 'Short-Term Forecasting',
    icon: Clock,
    colorVar: '--color-task-stf',
    metrics: ['SMAPE', 'MASE', 'OWA']
  },
  {
    label: 'Imputation',
    icon: Layers,
    colorVar: '--color-task-imp',
    metrics: ['MSE', 'MAE']
  },
  {
    label: 'Classification',
    icon: FileCode,
    colorVar: '--color-task-cls',
    metrics: ['Accuracy', 'F1 Score', 'Precision', 'Recall']
  },
  {
    label: 'Anomaly Detection',
    icon: AlertCircle,
    colorVar: '--color-task-ad',
    metrics: ['F1 Score', 'Precision', 'Recall']
  }
];

export default function MetricsGlossary() {
  const [searchQuery, setSearchQuery] = useState('');

  const isMetricVisible = useMemo(() => {
    if (!searchQuery) {
      return () => true;
    }
    const q = searchQuery.toLowerCase().trim();
    return (metric: MetricEntry) =>
      metric.name.toLowerCase().includes(q) ||
      metric.fullName.toLowerCase().includes(q) ||
      metric.description.toLowerCase().includes(q) ||
      metric.keywords.some(k => k.includes(q));
  }, [searchQuery]);

  const metricMap = useMemo(() => {
    const map = new Map<string, MetricEntry>();
    ALL_METRICS.forEach(m => map.set(m.name, m));
    return map;
  }, []);

  const groupsWithMetrics = useMemo(() => {
    return TASK_GROUPS.map(group => {
      const metrics = group.metrics
        .map(name => metricMap.get(name))
        .filter((m): m is MetricEntry => m !== undefined);
      return { ...group, metrics };
    });
  }, [metricMap]);

  const hasAnyVisible = useMemo(() => {
    return groupsWithMetrics.some(g => g.metrics.some(isMetricVisible));
  }, [groupsWithMetrics, isMetricVisible]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-[var(--accent)]" />
          <span>Metrics Glossary</span>
        </h1>
        <p className="text-[var(--muted)] mt-1 text-sm">
          Formulas, variables, and optimization directions organized by benchmark task.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-xs">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-3.5 w-3.5 text-[var(--muted)]" />
          </div>
          <input
            type="text"
            className="block w-full rounded-md border border-[var(--line)] bg-[var(--surface)] py-1.5 pl-9 pr-3 text-xs placeholder-[var(--muted)] focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] transition-colors"
            placeholder="Search metrics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {!hasAnyVisible ? (
        <div className="text-center py-12 text-sm text-[var(--muted)] bg-[var(--surface)] border border-[var(--line)] rounded-lg">
          No metrics matched your search.
        </div>
      ) : (
        <div className="space-y-8">
          {groupsWithMetrics.map((group) => {
            const visibleMetrics = group.metrics.filter(isMetricVisible);
            if (visibleMetrics.length === 0) return null;

            const Icon = group.icon;
            return (
              <section key={group.label}>
                <h2 className="text-sm font-bold mb-4 flex items-center gap-2 pl-3" style={{ borderLeft: `3px solid var(${group.colorVar})` }}>
                  <Icon className="h-4 w-4" style={{ color: `var(${group.colorVar})` }} />
                  <span>{group.label}</span>
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {visibleMetrics.map((m) => (
                    <MetricCard key={m.name} {...m} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}