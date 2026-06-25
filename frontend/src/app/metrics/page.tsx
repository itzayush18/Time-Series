'use client';

import React, { useState, useMemo } from 'react';
import katex from 'katex';
import { BookOpen, HelpCircle, ArrowUp, ArrowDown, Search, Cpu, Layers } from 'lucide-react';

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
  category: 'regression' | 'classification';
  variables: Variable[];
}

function MetricCard({ name, fullName, formula, description, direction, variables }: Omit<MetricCardProps, 'category'>) {
  const isHigher = direction === 'higher';

  // Render LaTeX formula to string
  const htmlFormula = useMemo(() => {
    try {
      return katex.renderToString(formula, { displayMode: true, throwOnError: false });
    } catch (e) {
      console.error(e);
      return formula;
    }
  }, [formula]);

  // Render LaTeX symbol helper
  const renderSymbolHtml = (sym: string) => {
    try {
      return katex.renderToString(sym, { displayMode: false, throwOnError: false });
    } catch (e) {
      return sym;
    }
  };

  return (
    <div className="bg-card/75 border border-border/80 rounded-2xl p-6 flex flex-col justify-between hover-glow transition-all duration-300 shadow-lg backdrop-blur-md">
      <div className="space-y-5">
        {/* Metric Name & Direction Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-xl font-black text-foreground tracking-tight">{name}</h3>
            <p className="text-[11px] text-muted-foreground font-semibold mt-0.5">{fullName}</p>
          </div>
          <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider border ${
            isHigher
              ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
              : 'bg-blue-500/10 text-blue-500 border-blue-500/20'
          }`}>
            {isHigher ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
            <span>{direction} is better</span>
          </span>
        </div>

        {/* LaTeX Math Equation Block */}
        <div className="bg-muted/60 px-4 py-5 rounded-xl overflow-x-auto border border-border/40 flex items-center justify-center min-h-[6rem] shadow-inner">
          <div
            className="text-foreground max-w-full text-lg select-all"
            dangerouslySetInnerHTML={{ __html: htmlFormula }}
          />
        </div>

        {/* Description Text */}
        <p className="text-xs text-muted-foreground leading-relaxed">
          {description}
        </p>

        {/* Math Legend / Variable Keys */}
        {variables.length > 0 && (
          <div className="border-t border-border/50 pt-4 space-y-3">
            <h4 className="text-[10px] font-black text-foreground uppercase tracking-widest">Formula Parameters</h4>
            <div className="grid grid-cols-1 gap-2.5">
              {variables.map((v, i) => (
                <div key={i} className="flex gap-3 text-xs items-start leading-normal">
                  <span 
                    className="font-mono text-primary font-bold min-w-[2.2rem] text-right shrink-0 select-none" 
                    dangerouslySetInnerHTML={{ __html: renderSymbolHtml(v.symbol) }}
                  />
                  <span className="text-muted-foreground">{v.meaning}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 border-t border-border/50 pt-4 flex items-center gap-1.5 text-[10px] text-muted-foreground">
        <HelpCircle className="h-3.5 w-3.5 text-primary/70" />
        <span>Standard validation benchmark metric.</span>
      </div>
    </div>
  );
}

export default function MetricsGlossary() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'regression' | 'classification'>('all');

  const metricsList: MetricCardProps[] = [
    {
      name: 'MSE',
      fullName: 'Mean Squared Error',
      formula: 'MSE = \\frac{1}{n} \\sum_{i=1}^{n} (y_i - \\hat{y}_i)^2',
      description: 'Measures the average of the squares of the errors—that is, the average squared difference between the estimated values and the actual value. It places a higher penalty on large errors and outlier values due to the squaring term.',
      direction: 'lower',
      category: 'regression',
      variables: [
        { symbol: 'y_i', meaning: 'Actual ground truth value at time step i' },
        { symbol: '\\hat{y}_i', meaning: 'Model forecast or predicted value at time step i' },
        { symbol: 'n', meaning: 'Total number of evaluation data points' }
      ]
    },
    {
      name: 'MAE',
      fullName: 'Mean Absolute Error',
      formula: 'MAE = \\frac{1}{n} \\sum_{i=1}^{n} |y_i - \\hat{y}_i|',
      description: 'Measures the average magnitude of absolute differences between predictions and actual observations. It represents the direct average distance from targets, treating all deviations equally regardless of direction.',
      direction: 'lower',
      category: 'regression',
      variables: [
        { symbol: 'y_i', meaning: 'Actual ground truth value at time step i' },
        { symbol: '\\hat{y}_i', meaning: 'Model forecast or predicted value at time step i' },
        { symbol: 'n', meaning: 'Total number of evaluation data points' }
      ]
    },
    {
      name: 'SMAPE',
      fullName: 'Symmetric Mean Absolute Percentage Error',
      formula: 'SMAPE = \\frac{200\\%}{n} \\sum_{i=1}^{n} \\frac{|y_i - \\hat{y}_i|}{|y_i| + |\\hat{y}_i|}',
      description: 'An accuracy measure based on percentage (or relative) errors. It is scale-independent, making it highly suitable for comparing forecasting performance across datasets with widely varying scales.',
      direction: 'lower',
      category: 'regression',
      variables: [
        { symbol: 'y_i', meaning: 'Actual ground truth value at time step i' },
        { symbol: '\\hat{y}_i', meaning: 'Model forecast or predicted value at time step i' },
        { symbol: 'n', meaning: 'Total number of evaluation data points' }
      ]
    },
    {
      name: 'MASE',
      fullName: 'Mean Absolute Scaled Error',
      formula: 'MASE = \\frac{\\sum_{i=1}^{n} |y_i - \\hat{y}_i|}{\\frac{n}{n-1} \\sum_{i=2}^{n} |y_i - y_{i-1}|}',
      description: 'A scale-free benchmark metric that compares the Mean Absolute Error of the forecast model to the MAE of a simple naive persistence forecast. A value less than 1 indicates the model outperforms the naive baseline.',
      direction: 'lower',
      category: 'regression',
      variables: [
        { symbol: 'y_i', meaning: 'Actual ground truth value at time step i' },
        { symbol: '\\hat{y}_i', meaning: 'Model forecast or predicted value at time step i' },
        { symbol: 'y_{i-1}', meaning: 'Actual ground truth value at previous step i - 1' },
        { symbol: 'n', meaning: 'Total number of evaluation data points' }
      ]
    },
    {
      name: 'OWA',
      fullName: 'Overall Weighted Average',
      formula: 'OWA = \\frac{1}{2} \\left( \\frac{\\text{SMAPE}}{\\text{SMAPE}_{\\text{naive2}}} + \\frac{\\text{MASE}}{\\text{MASE}_{\\text{naive2}}} \\right)',
      description: 'The standard evaluation index in the M4 forecasting competition. It computes the average of the model\'s SMAPE and MASE relative to the Naive2 baseline model. An OWA value of less than 1 indicates the model outperforms the baseline.',
      direction: 'lower',
      category: 'regression',
      variables: [
        { symbol: '\\text{SMAPE}', meaning: 'Symmetric Mean Absolute Percentage Error of the model' },
        { symbol: '\\text{MASE}', meaning: 'Mean Absolute Scaled Error of the model' },
        { symbol: '\\text{SMAPE}_{\\text{naive2}}', meaning: 'Symmetric Mean Absolute Percentage Error of the Naive2 baseline' },
        { symbol: '\\text{MASE}_{\\text{naive2}}', meaning: 'Mean Absolute Scaled Error of the Naive2 baseline' }
      ]
    },
    {
      name: 'Accuracy',
      fullName: 'Classification Accuracy',
      formula: '\\text{Accuracy} = \\frac{TP + TN}{TP + TN + FP + FN}',
      description: 'Represents the ratio of correctly predicted instances (both true positives and true negatives) out of the total instances evaluated. Primarily used as the primary benchmark metric for categorization/classification tasks.',
      direction: 'higher',
      category: 'classification',
      variables: [
        { symbol: 'TP', meaning: 'True Positives (correctly identified positive classes)' },
        { symbol: 'TN', meaning: 'True Negatives (correctly identified negative classes)' },
        { symbol: 'FP', meaning: 'False Positives (incorrectly flagged positive classes)' },
        { symbol: 'FN', meaning: 'False Negatives (incorrectly flagged negative classes)' }
      ]
    },
    {
      name: 'F1 Score',
      fullName: 'Balanced F-Score',
      formula: 'F_1 = 2 \\cdot \\frac{\\text{Precision} \\cdot \\text{Recall}}{\\text{Precision} + \\text{Recall}}',
      description: 'The harmonic mean of precision and recall. It balances false positives and false negatives, providing a reliable aggregate index for anomaly detection where anomalous sequences are highly sparse/imbalanced.',
      direction: 'higher',
      category: 'classification',
      variables: [
        { symbol: 'F_1', meaning: 'Balanced aggregate index score (0 to 1 range)' },
        { symbol: '\\text{Precision}', meaning: 'Ratio of correct positive predictions: \\frac{TP}{TP + FP}' },
        { symbol: '\\text{Recall}', meaning: 'Ratio of positive instances identified: \\frac{TP}{TP + FN}' }
      ]
    }
  ];

  const filteredMetrics = useMemo(() => {
    return metricsList.filter((m) => {
      // 1. Category Filter
      if (activeCategory !== 'all' && m.category !== activeCategory) {
        return false;
      }
      // 2. Search Query Filter
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        m.name.toLowerCase().includes(q) ||
        m.fullName.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, activeCategory]);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between border-b border-border pb-6">
        <div>
          <h1 className="text-2xl font-black text-foreground flex items-center gap-2">
            <BookOpen className="h-6.5 w-6.5 text-primary" />
            <span>Evaluation Metrics Glossary</span>
          </h1>
          <p className="text-muted-foreground mt-1 text-sm max-w-2xl">
            An overview of the mathematical formulas, variables, and optimization directions of the evaluation metrics used to grade model rankings on this platform.
          </p>
        </div>

        {/* Filter Input */}
        <div className="relative w-full md:max-w-xs">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-4 w-4 text-muted-foreground" />
          </div>
          <input
            type="text"
            className="block w-full rounded-lg border border-border bg-card py-2 pl-10 pr-3 text-sm placeholder-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all shadow-sm"
            placeholder="Search metrics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Tabs Container */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex gap-1 bg-muted p-1 rounded-xl border border-border/80 w-fit">
          <button
            onClick={() => setActiveCategory('all')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all duration-200 cursor-pointer ${
              activeCategory === 'all'
                ? 'bg-card text-foreground shadow-sm border border-border/50'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            All Metrics
          </button>
          <button
            onClick={() => setActiveCategory('regression')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all duration-200 cursor-pointer ${
              activeCategory === 'regression'
                ? 'bg-card text-foreground shadow-sm border border-border/50'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Regression & Forecasting
          </button>
          <button
            onClick={() => setActiveCategory('classification')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all duration-200 cursor-pointer ${
              activeCategory === 'classification'
                ? 'bg-card text-foreground shadow-sm border border-border/50'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Classification & Detection
          </button>
        </div>
        
        <div className="text-xs text-muted-foreground flex items-center gap-1.5 bg-card px-3 py-1.5 rounded-lg border border-border/80 w-fit">
          <Cpu className="h-3.5 w-3.5 text-primary" />
          <span>Active Metrics: <strong className="text-foreground">{filteredMetrics.length}</strong></span>
        </div>
      </div>

      {/* Grid of Metric Cards */}
      {filteredMetrics.length === 0 ? (
        <div className="text-center py-16 text-sm text-muted-foreground bg-card border border-border rounded-2xl shadow-inner">
          No metrics matched your active search filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMetrics.map((m) => {
            const { category, ...rest } = m;
            return <MetricCard key={m.name} {...rest} />;
          })}
        </div>
      )}
    </div>
  );
}
