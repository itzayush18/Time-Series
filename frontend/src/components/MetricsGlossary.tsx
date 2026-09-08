'use client';

import React, { useState, useMemo } from 'react';
import katex from 'katex';
import { BookOpen, HelpCircle, ArrowUp, ArrowDown, Search, AlertCircle, Loader2 } from 'lucide-react';
import { MetricConfig } from '@/services/api';
import { metricNames, taskLabel, taskTheme, useTaskConfigs } from '@/lib/tasks';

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
    if (!formula) return '';
    return katex.renderToString(formula, { displayMode: true, throwOnError: false });
  }, [formula]);

  const renderSymbolHtml = (sym: string) =>
    katex.renderToString(sym, { displayMode: false, throwOnError: false });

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

        {htmlFormula && (
          <div className="bg-[var(--line)]/30 px-4 py-4 rounded-lg border border-[var(--line)]/50 min-h-[4rem] flex items-center justify-start overflow-x-auto">
            <div
              className="text-[var(--text)] text-xs sm:text-sm select-all whitespace-nowrap"
              dangerouslySetInnerHTML={{ __html: htmlFormula }}
            />
          </div>
        )}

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

/** Formula and parameter reference, keyed by the metric name in the database.
 *  Which task shows which metric is NOT here — that comes from task_metrics via
 *  GET /tasks/config, as does each metric's optimisation direction. */
const GLOSSARY: Record<string, Omit<MetricCardProps, 'name' | 'direction'> & { keywords: string[] }> = {
  MSE: {
    fullName: 'Mean Squared Error',
    formula: 'MSE = \\frac{1}{n} \\sum_{i=1}^{n} (y_i - \\hat{y}_i)^2',
    description: 'Average squared difference between predictions and actual values. Penalizes large errors heavily due to the squaring term.',
    keywords: ['mse', 'mean squared error', 'forecasting', 'regression'],
    variables: [
      { symbol: 'y_i', meaning: 'Actual value at time step i' },
      { symbol: '\\hat{y}_i', meaning: 'Predicted value at time step i' },
      { symbol: 'n', meaning: 'Number of evaluation points' }
    ]
  },
  MAE: {
    fullName: 'Mean Absolute Error',
    formula: 'MAE = \\frac{1}{n} \\sum_{i=1}^{n} |y_i - \\hat{y}_i|',
    description: 'Average absolute difference between predictions and actuals. Treats all deviations equally regardless of direction.',
    keywords: ['mae', 'mean absolute error', 'forecasting', 'regression'],
    variables: [
      { symbol: 'y_i', meaning: 'Actual value at time step i' },
      { symbol: '\\hat{y}_i', meaning: 'Predicted value at time step i' },
      { symbol: 'n', meaning: 'Number of evaluation points' }
    ]
  },
  SMAPE: {
    fullName: 'Symmetric Mean Absolute Percentage Error',
    formula: 'SMAPE = \\frac{200\\%}{n} \\sum_{i=1}^{n} \\frac{|y_i - \\hat{y}_i|}{|y_i| + |\\hat{y}_i|}',
    description: 'Scale-independent percentage error metric. Suitable for comparing across datasets with widely varying scales.',
    keywords: ['smape', 'symmetric mean absolute percentage error', 'forecasting'],
    variables: [
      { symbol: 'y_i', meaning: 'Actual value at time step i' },
      { symbol: '\\hat{y}_i', meaning: 'Predicted value at time step i' },
      { symbol: 'n', meaning: 'Number of evaluation points' }
    ]
  },
  MASE: {
    fullName: 'Mean Absolute Scaled Error',
    formula: 'MASE = \\frac{\\sum_{i=1}^{n} |y_i - \\hat{y}_i|}{\\frac{n}{n-1} \\sum_{i=2}^{n} |y_i - y_{i-1}|}',
    description: 'Compares model MAE against a naive persistence forecast. Values below 1 indicate the model outperforms the baseline.',
    keywords: ['mase', 'mean absolute scaled error', 'forecasting'],
    variables: [
      { symbol: 'y_i', meaning: 'Actual value at time step i' },
      { symbol: '\\hat{y}_i', meaning: 'Predicted value at time step i' },
      { symbol: 'y_{i-1}', meaning: 'Previous actual value' },
      { symbol: 'n', meaning: 'Number of evaluation points' }
    ]
  },
  OWA: {
    fullName: 'Overall Weighted Average',
    formula: 'OWA = \\frac{1}{2} \\left( \\frac{\\text{SMAPE}}{\\text{SMAPE}_{\\text{naive2}}} + \\frac{\\text{MASE}}{\\text{MASE}_{\\text{naive2}}} \\right)',
    description: 'M4 competition standard. Averages SMAPE and MASE relative to the Naive2 baseline. Values below 1 indicate outperformance.',
    keywords: ['owa', 'overall weighted average', 'forecasting', 'm4'],
    variables: [
      { symbol: '\\text{SMAPE}', meaning: 'Model symmetric MAPE' },
      { symbol: '\\text{MASE}', meaning: 'Model scaled error' },
      { symbol: '\\text{SMAPE}_{\\text{naive2}}', meaning: 'Naive2 baseline SMAPE' },
      { symbol: '\\text{MASE}_{\\text{naive2}}', meaning: 'Naive2 baseline MASE' }
    ]
  },
  Accuracy: {
    fullName: 'Classification Accuracy',
    formula: '\\text{Accuracy} = \\frac{TP + TN}{TP + TN + FP + FN}',
    description: 'Ratio of correctly predicted instances out of total evaluations. Standard metric for classification tasks.',
    keywords: ['accuracy', 'classification', 'acc'],
    variables: [
      { symbol: 'TP', meaning: 'True positives' },
      { symbol: 'TN', meaning: 'True negatives' },
      { symbol: 'FP', meaning: 'False positives' },
      { symbol: 'FN', meaning: 'False negatives' }
    ]
  },
  F1: {
    fullName: 'Balanced F-Score',
    formula: 'F_1 = 2 \\cdot \\frac{\\text{Precision} \\cdot \\text{Recall}}{\\text{Precision} + \\text{Recall}}',
    description: 'Harmonic mean of precision and recall. Balances false positives and false negatives for imbalanced anomaly detection.',
    keywords: ['f1', 'f1 score', 'f-score', 'anomaly detection', 'classification'],
    variables: [
      { symbol: 'F_1', meaning: 'Balanced index score (0 to 1)' },
      { symbol: '\\text{Precision}', meaning: 'TP / (TP + FP)' },
      { symbol: '\\text{Recall}', meaning: 'TP / (TP + FN)' }
    ]
  },
  Precision: {
    fullName: 'Positive Predictive Value',
    formula: '\\text{Precision} = \\frac{TP}{TP + FP}',
    description: 'Ratio of correctly identified positive instances out of all instances flagged as positive. Measures the accuracy of positive predictions — critical when false alarms are costly.',
    keywords: ['precision', 'positive predictive value', 'anomaly detection', 'classification'],
    variables: [
      { symbol: 'TP', meaning: 'True positives' },
      { symbol: 'FP', meaning: 'False positives' }
    ]
  },
  Recall: {
    fullName: 'Sensitivity / True Positive Rate',
    formula: '\\text{Recall} = \\frac{TP}{TP + FN}',
    description: 'Ratio of correctly identified positive instances out of all actual positives. Measures the model ability to find all relevant instances — critical when missing a positive is costly.',
    keywords: ['recall', 'sensitivity', 'true positive rate', 'anomaly detection', 'classification'],
    variables: [
      { symbol: 'TP', meaning: 'True positives' },
      { symbol: 'FN', meaning: 'False negatives' }
    ]
  },
};

interface MetricEntry extends MetricCardProps {
  keywords: string[];
}

/** DB metric + optional glossary detail -> a card. A metric an admin adds shows
 *  up with its direction and a note, rather than vanishing from the glossary. */
function toEntry(metric: MetricConfig): MetricEntry {
  const ref = GLOSSARY[metric.name];
  return {
    name: metric.name,
    fullName: ref?.fullName ?? metric.name,
    formula: ref?.formula ?? '',
    description: ref?.description ?? 'No formula has been recorded for this metric yet.',
    direction: metric.higher_is_better ? 'higher' : 'lower',
    variables: ref?.variables ?? [],
    keywords: ref?.keywords ?? [metric.name.toLowerCase()],
  };
}

export default function MetricsGlossary() {
  const [searchQuery, setSearchQuery] = useState('');
  // Groups, their metrics and each metric's direction come from task_metrics.
  const { configs, loading, error } = useTaskConfigs();

  const query = searchQuery.toLowerCase().trim();
  const isMetricVisible = (metric: MetricEntry) =>
    !query ||
    metric.name.toLowerCase().includes(query) ||
    metric.fullName.toLowerCase().includes(query) ||
    metric.description.toLowerCase().includes(query) ||
    metric.keywords.some(k => k.includes(query));

  const groups = useMemo(() => configs.map((config) => {
    const order = metricNames(config);
    const byName = new Map(config.metrics.map((m) => [m.name, m]));
    return {
      name: config.name,
      label: taskLabel(config.name),
      color: taskTheme(config.name).hex,
      metrics: order.map((n) => byName.get(n)).filter((m): m is MetricConfig => !!m).map(toEntry),
    };
  }), [configs]);

  const hasAnyVisible = groups.some(g => g.metrics.some(isMetricVisible));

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

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-[var(--muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Loading metric configuration…</span>
        </div>
      ) : error ? (
        <div className="flex items-center gap-2 py-12 justify-center text-sm text-[var(--destructive)]">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      ) : !hasAnyVisible ? (
        <div className="text-center py-12 text-sm text-[var(--muted)] bg-[var(--surface)] border border-[var(--line)] rounded-lg">
          No metrics matched your search.
        </div>
      ) : (
        <div className="space-y-8">
          {groups.map((group) => {
            const visibleMetrics = group.metrics.filter(isMetricVisible);
            if (visibleMetrics.length === 0) return null;

            return (
              <section key={group.name}>
                <h2 className="text-sm font-bold mb-4 flex items-center gap-2 pl-3" style={{ borderLeft: `3px solid ${group.color}` }}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: group.color }} />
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
