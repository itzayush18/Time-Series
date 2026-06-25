'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  TrendingUp,
  Clock,
  Layers,
  FileCode,
  AlertCircle,
  Globe,
  LineChart,
  HelpCircle,
  Activity,
  Thermometer,
  DollarSign,
  HeartPulse,
  CloudSun,
  Wifi
} from 'lucide-react';

const TASK_NAME_TO_ID: Record<string, string> = {
  'Long-Term Forecasting': 'long_term_forecasting',
  'Short-Term Forecasting': 'short_term_forecasting',
  'Imputation': 'imputation',
  'Classification': 'classification',
  'Anomaly Detection': 'anomaly_detection'
};

const TASK_COLOR_VAR: Record<string, string> = {
  long_term_forecasting: '--color-task-ltf',
  short_term_forecasting: '--color-task-stf',
  imputation: '--color-task-imp',
  classification: '--color-task-cls',
  anomaly_detection: '--color-task-ad'
};

const TASKS = [
  {
    id: 'long_term_forecasting',
    name: 'Long-Term Forecasting',
    icon: TrendingUp,
    metric: 'MSE / MAE',
    description: 'Predicting values far into the future given a historical lookback window. Critical for capacity planning, energy scheduling, and long-range weather analysis.',
    detail: 'Evaluations typically test prediction horizons of 96, 192, 336, and 720 steps. Models must capture multi-scale periodic patterns without accumulating error over long paths.',
    datasets: 'ETT, Weather, Traffic, ECL, Exchange'
  },
  {
    id: 'short_term_forecasting',
    name: 'Short-Term Forecasting',
    icon: Clock,
    metric: 'SMAPE / MASE / OWA',
    description: 'Predicting adjacent values in the near horizon. Used in high-frequency trading, real-time load management, and routing optimization.',
    detail: 'Uses scale-independent metrics like SMAPE for stable evaluations across series with high variance. MASE and OWA provide comparison against Naive2 baselines.',
    datasets: 'M4 Dataset (Hourly, Daily, Weekly, Monthly)'
  },
  {
    id: 'imputation',
    name: 'Imputation',
    icon: Layers,
    metric: 'MSE / MAE',
    description: 'Reconstructing missing values in historical sequences. Essential for repairing corrupted sensor data or transmission losses.',
    detail: 'Evaluation hides random portions of the series (12.5%, 25%, 50%) and measures reconstruction quality. Requires bi-directional temporal context understanding.',
    datasets: 'ETT, Weather, ECL'
  },
  {
    id: 'classification',
    name: 'Classification',
    icon: FileCode,
    metric: 'Accuracy',
    description: 'Assigning a category label to an entire time series snippet. Used for ECG heartbeat classification, gesture recognition, and machinery wear detection.',
    detail: 'Tests whether architectures can extract shapelets or frequency features that separate different physical states or behaviors.',
    datasets: 'UEA Multivariate Time Series Archive (30 datasets)'
  },
  {
    id: 'anomaly_detection',
    name: 'Anomaly Detection',
    icon: AlertCircle,
    metric: 'F1-Score',
    description: 'Identifying outlier observations in streaming data. Common in cybersecurity, fraud monitoring, and industrial system health checks.',
    detail: 'Point-adjustment strategies flag entire contiguous anomaly blocks if any single segment is detected. Evaluated via precision, recall, and F1.',
    datasets: 'SMD, MSL, PSM, SWAT'
  }
];

const USE_CASES = [
  {
    title: 'Energy & Utilities',
    icon: Activity,
    description: 'Load forecasting for grid balancing, renewable energy output prediction (solar, wind), and electricity price modeling.'
  },
  {
    title: 'Finance & Economics',
    icon: DollarSign,
    description: 'Stock price prediction, risk modeling, algorithmic trading, exchange rate forecasting, and macroeconomic indicator tracking.'
  },
  {
    title: 'Healthcare',
    icon: HeartPulse,
    description: 'Patient vital sign monitoring, ECG anomaly detection, disease progression modeling, and drug efficacy tracking over time.'
  },
  {
    title: 'Weather & Climate',
    icon: CloudSun,
    description: 'Temperature and precipitation forecasting, climate trend analysis, severe weather event prediction, and ocean current modeling.'
  },
  {
    title: 'Manufacturing & IoT',
    icon: Wifi,
    description: 'Predictive maintenance from sensor data, production line quality monitoring, equipment remaining useful life estimation.'
  },
  {
    title: 'Transportation',
    icon: Thermometer,
    description: 'Traffic flow prediction, public transit demand forecasting, route optimization, and fleet management.'
  }
];

const DATASETS = [
  {
    name: 'ETT (Electricity Transformer Temperature)',
    frequency: 'Hourly (ETTh1, ETTh2) & 15-min (ETTm1, ETTm2)',
    features: '7 (Multivariate)',
    description: 'Tracks oil temperature and six indicator loads from electricity transformers. Standard benchmark for daily and seasonal thermodynamics.',
    use: 'Long-Term Forecasting, Imputation'
  },
  {
    name: 'ECL (Electricity Consuming Load)',
    frequency: 'Hourly',
    features: '321 (High-Dimensional)',
    description: 'Hourly electricity consumption of 321 clients. Challenges models with diverse consumer behaviors in high-dimensional space.',
    use: 'Long-Term Forecasting, Imputation'
  },
  {
    name: 'Weather',
    frequency: '10-Minute',
    features: '21 (Multivariate)',
    description: '21 meteorological indicators across the USA. Strong physical constraints and multi-cycle seasonality.',
    use: 'Long-Term Forecasting, Imputation, Anomaly Detection'
  },
  {
    name: 'Traffic',
    frequency: 'Hourly',
    features: '862 (High-Dimensional)',
    description: 'Road occupancy rates from San Francisco bay area sensors. Spatial correlation with temporal rush-hour cycles.',
    use: 'Long-Term Forecasting'
  },
  {
    name: 'Exchange',
    frequency: 'Daily',
    features: '8 (Multivariate)',
    description: 'Daily exchange rates of 8 major currencies. Dominated by market noise with no periodic seasonality.',
    use: 'Long-Term Forecasting'
  },
  {
    name: 'UEA Archive',
    frequency: 'Varies',
    features: 'Variable',
    description: '30 datasets spanning medical scans, motion analysis, and sound waves. Tests general representation learning.',
    use: 'Classification'
  }
];

export default function TimeSeriesGuide() {
  return (
    <div className="space-y-10 pb-16">
      <span className="text-xs text-[var(--muted)] font-medium">Time Series Guide</span>

      {/* Section 1: What is a Time Series */}
      <section>
        <h2 className="text-xl font-bold mb-4">What is a Time Series?</h2>
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5 space-y-4">
          <p className="text-sm text-[var(--text)] leading-relaxed">
            To understand how data changes over time, <strong>Time Series Analysis and Forecasting</strong> are used, which help track past patterns and predict future values. It is widely used in finance, weather, sales, and sensor data.
          </p>
          <p className="text-sm text-[var(--muted)] leading-relaxed">
            A <strong className="text-[var(--text)]">time series</strong> is a sequence of data points recorded at successive time intervals. Unlike standard tabular data where each row is independent, time series data carries ordered dependencies — what happened in the past directly influences what happens next.
          </p>
          <p className="text-sm text-[var(--muted)] leading-relaxed">
            For example, today&apos;s temperature depends on yesterday&apos;s; this month&apos;s electricity demand depends on last month&apos;s and the same month a year ago. This temporal structure is both what makes time series data challenging and what makes it predictable.
          </p>

          <div className="rounded-lg overflow-hidden border border-[var(--line)] max-w-md mx-auto">
            <Image
              src="/images/guide/line-plot.png"
              alt="Line plot visualization of time series data with time on X-axis and observed values on Y-axis"
              width={621}
              height={462}
              className="w-full h-auto"
            />
          </div>
          <p className="text-xs text-[var(--muted)] italic">
            Time series are commonly visualised using a line plot with time on the X-axis and observed values on the Y-axis. This visualization helps identify trends, fluctuations, and underlying patterns.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[var(--muted)]">
            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] mt-1.5 shrink-0" />
              <span>Focuses on data collected at regular time intervals</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] mt-1.5 shrink-0" />
              <span>Helps identify trends, seasonality and sudden changes</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] mt-1.5 shrink-0" />
              <span>Useful for planning, prediction and decision-making</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] mt-1.5 shrink-0" />
              <span>Common methods include ARIMA, exponential smoothing and machine learning models</span>
            </div>
          </div>

          <div className="border-t border-[var(--line)] pt-4 space-y-3">
            <h3 className="text-sm font-semibold">Key Characteristics</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-[var(--line)]/50 rounded-lg p-3 border border-[var(--line)]">
                <span className="text-sm font-medium block mb-0.5">Temporal Dependence</span>
                <span className="text-xs text-[var(--muted)]">Observations are correlated with their neighbors. The order matters — shuffling destroys the signal.</span>
              </div>
              <div className="bg-[var(--line)]/50 rounded-lg p-3 border border-[var(--line)]">
                <span className="text-sm font-medium block mb-0.5">Trend &amp; Seasonality</span>
                <span className="text-xs text-[var(--muted)]">Long-term direction (upward, downward) and repeating cycles (daily, weekly, yearly) structure the data.</span>
              </div>
              <div className="bg-[var(--line)]/50 rounded-lg p-3 border border-[var(--line)]">
                <span className="text-sm font-medium block mb-0.5">Non-Stationarity</span>
                <span className="text-xs text-[var(--muted)]">Statistical properties shift over time — the mean and variance of January temperatures are not the same as July&apos;s.</span>
              </div>
              <div className="bg-[var(--line)]/50 rounded-lg p-3 border border-[var(--line)]">
                <span className="text-sm font-medium block mb-0.5">Noise &amp; Irregularity</span>
                <span className="text-xs text-[var(--muted)]">Real-world data contains measurement errors, missing values, and unexpected shocks.</span>
              </div>
            </div>
          </div>

          <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-4 flex gap-3">
            <HelpCircle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="text-sm font-medium">The Challenge of Non-Stationarity</span>
              <p className="text-xs text-[var(--muted)] leading-relaxed">
                Real-world series constantly undergo distribution shifts. The mean and variance change over time, caused by external events, shifting demand patterns, or seasonal cycles. Modern deep learning models employ specialized layers like RevIN (Reversible Instance Normalization) to normalize inputs and denormalize predictions dynamically.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Importance & Components */}
      <section>
        <h2 className="text-base font-bold mb-4">Importance of Time Series Analysis</h2>
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[var(--line)]/40 rounded-lg p-4 border border-[var(--line)]">
              <h3 className="text-sm font-semibold mb-1">Predicting Future Trends</h3>
              <p className="text-xs text-[var(--muted)]">Helps forecast outcomes like demand, revenue, or stock prices with quantifiable confidence intervals.</p>
            </div>
            <div className="bg-[var(--line)]/40 rounded-lg p-4 border border-[var(--line)]">
              <h3 className="text-sm font-semibold mb-1">Detecting Patterns &amp; Anomalies</h3>
              <p className="text-xs text-[var(--muted)]">Identifies cycles, seasonal effects, and unusual behaviors that signal emerging issues or opportunities.</p>
            </div>
            <div className="bg-[var(--line)]/40 rounded-lg p-4 border border-[var(--line)]">
              <h3 className="text-sm font-semibold mb-1">Risk Mitigation</h3>
              <p className="text-xs text-[var(--muted)]">Provides early warnings to prevent potential losses in supply chains, financial markets, and critical infrastructure.</p>
            </div>
            <div className="bg-[var(--line)]/40 rounded-lg p-4 border border-[var(--line)]">
              <h3 className="text-sm font-semibold mb-1">Strategic Planning</h3>
              <p className="text-xs text-[var(--muted)]">Supports budgeting, staffing, inventory, and policy decisions with data-driven projections.</p>
            </div>
          </div>
          <div className="bg-[var(--line)]/40 rounded-lg p-4 border border-[var(--line)]">
            <h3 className="text-sm font-semibold mb-1">Competitive Advantage</h3>
            <p className="text-xs text-[var(--muted)]">Enables faster response to market changes and optimized operations through real-time monitoring and adaptive forecasting.</p>
          </div>

          <div className="rounded-lg overflow-hidden border border-[var(--line)] max-w-lg mx-auto">
            <Image
              src="/images/guide/components_of_time_series.webp"
              alt="Components of time series data showing trend, seasonality, cyclical variations and irregularity"
              width={800}
              height={400}
              className="w-full h-auto"
            />
          </div>

          <div className="border-t border-[var(--line)] pt-4 space-y-3">
            <h3 className="text-sm font-semibold">Components of Time Series Data</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[var(--line)]/30 rounded-lg p-3 border border-[var(--line)]">
                <span className="text-sm font-medium block mb-0.5">Trend</span>
                <span className="text-xs text-[var(--muted)]">Long-term movement showing increase, decrease, or stability. Can be linear or nonlinear.</span>
              </div>
              <div className="bg-[var(--line)]/30 rounded-lg p-3 border border-[var(--line)]">
                <span className="text-sm font-medium block mb-0.5">Seasonality</span>
                <span className="text-xs text-[var(--muted)]">Regular patterns repeating at fixed intervals like daily, monthly, or yearly, often due to seasons or events.</span>
              </div>
              <div className="bg-[var(--line)]/30 rounded-lg p-3 border border-[var(--line)]">
                <span className="text-sm font-medium block mb-0.5">Cyclical Variations</span>
                <span className="text-xs text-[var(--muted)]">Long-term fluctuations without fixed periods, typically linked to economic or business cycles.</span>
              </div>
              <div className="bg-[var(--line)]/30 rounded-lg p-3 border border-[var(--line)]">
                <span className="text-sm font-medium block mb-0.5">Irregularity (Noise)</span>
                <span className="text-xs text-[var(--muted)]">Random, unpredictable variations caused by external events, measurement errors, or unforeseen factors.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Real-World Use Cases */}
      <section>
        <h2 className="text-base font-bold mb-4">Where Time Series Analysis is Used</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {USE_CASES.map((uc) => {
            const Icon = uc.icon;
            return (
              <div key={uc.title} className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-[var(--accent)]/10 text-[var(--accent)] shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-sm font-semibold">{uc.title}</h3>
                    <p className="text-xs text-[var(--muted)] leading-relaxed">{uc.description}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 4: When to Use */}
      <section>
        <h2 className="text-base font-bold mb-4">When Should You Use Time Series Forecasting</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[var(--surface)] border border-emerald-500/30 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Use Time Series Forecasting When</span>
            </h3>
            <ul className="space-y-2 text-xs text-[var(--muted)]">
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 mt-0.5">&check;</span>
                <span>Historical data is consistent and reliable.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 mt-0.5">&check;</span>
                <span>Temporal patterns or trends exist in the data.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 mt-0.5">&check;</span>
                <span>Future behavior depends on past observations.</span>
              </li>
            </ul>
          </div>
          <div className="bg-[var(--surface)] border border-rose-500/30 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <span>Avoid Time Series Forecasting When</span>
            </h3>
            <ul className="space-y-2 text-xs text-[var(--muted)]">
              <li className="flex items-start gap-2">
                <span className="text-rose-500 mt-0.5">&times;</span>
                <span>Data is highly noisy or erratic with no clear structure.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-rose-500 mt-0.5">&times;</span>
                <span>No meaningful historical patterns are present.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-rose-500 mt-0.5">&times;</span>
                <span>Key influencing factors are unknown or unpredictable.</span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Section 5: How Evaluation Works */}
      <section>
        <h2 className="text-base font-bold mb-4">How Time Series Evaluation Works</h2>
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-6 md:p-8">
          <div className="rounded-lg overflow-hidden border border-[var(--line)] mb-6 max-w-lg mx-auto">
            <Image
              src="/images/guide/mutifore.png"
              alt="Multi-forecasting concept illustration showing multiple forecast horizons"
              width={855}
              height={530}
              className="w-full h-auto"
            />
          </div>
          <p className="text-sm text-[var(--muted)] leading-relaxed mb-6">
            At the core of every benchmark is a simple idea: take a window of past observations and predict what comes next. The relationship between these two windows defines the difficulty and the modeling strategy.
          </p>

          <div className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-[var(--muted)]">
                <span>Lookback window (input)</span>
                <span className="font-mono">L = 96 steps</span>
              </div>
              <div className="h-7 w-full bg-blue-500/10 rounded border border-blue-500/30 flex items-center px-3">
                <div className="h-full bg-blue-500/25 rounded-l" style={{ width: '50%' }} />
                <span className="text-xs text-blue-400 font-medium ml-2">Historical context</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs text-[var(--muted)]">
                <span>Forecast horizon (prediction)</span>
                <span className="font-mono">H = 96 steps</span>
              </div>
              <div className="h-7 w-full bg-emerald-500/10 rounded border border-emerald-500/30 flex items-center px-3">
                <div className="h-full bg-emerald-500/25 rounded-l" style={{ width: '50%' }} />
                <span className="text-xs text-emerald-400 font-medium ml-2">Future prediction</span>
              </div>
            </div>

            <div className="flex gap-3 pt-2 text-xs text-[var(--muted)]">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500" /> Input: past sequence</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> Output: future sequence</span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Benchmark Tasks */}
      <section>
        <h2 className="text-base font-bold mb-4">Benchmark Tasks</h2>
        <div className="space-y-4">
          {TASKS.map((task) => {
            const Icon = task.icon;
            const colorVar = `var(${TASK_COLOR_VAR[task.id] || '--color-task-ltf'})`;
            return (
              <div
                key={task.id}
                className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5"
                style={{ borderLeftColor: colorVar, borderLeftWidth: '3px' }}
              >
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="shrink-0">
                    <div className="p-2.5 rounded-lg w-fit" style={{ backgroundColor: `color-mix(in srgb, ${colorVar} 15%, transparent)`, color: colorVar }}>
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="flex-1 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <h3 className="font-semibold text-sm">{task.name}</h3>
                      <span className="text-xs font-medium px-2 py-0.5 rounded" style={{ backgroundColor: `color-mix(in srgb, ${colorVar} 15%, transparent)`, color: colorVar }}>
                        {task.metric}
                      </span>
                    </div>
                    <p className="text-sm text-[var(--muted)] leading-relaxed">
                      {task.description}
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      <div className="bg-[var(--line)]/30 rounded-lg p-3 text-xs">
                        <span className="font-medium text-[var(--text)] block mb-1">Details</span>
                        <span className="text-[var(--muted)]">{task.detail}</span>
                      </div>
                      <div className="bg-[var(--line)]/30 rounded-lg p-3 text-xs flex flex-col justify-between">
                        <div>
                          <span className="font-medium text-[var(--text)] block mb-1">Benchmarks</span>
                          <span className="text-[var(--muted)]">{task.datasets}</span>
                        </div>
                        <div className="pt-3">
                          <Link
                            href={`/leaderboard/${task.id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                          >
                            <span>View Leaderboard</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Section 7: Datasets */}
      <section>
        <h2 className="text-base font-bold mb-4">Datasets</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DATASETS.map((ds) => (
            <div
              key={ds.name}
              className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-5"
            >
              <h3 className="text-sm font-semibold flex items-center gap-2 mb-2">
                <Globe className="h-4 w-4 text-[var(--accent)]" />
                <span>{ds.name}</span>
              </h3>
              <p className="text-xs text-[var(--muted)] leading-relaxed mb-3">
                {ds.description}
              </p>
              <div className="border-t border-[var(--line)] pt-3 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[var(--muted)] block">Frequency</span>
                  <span className="font-medium">{ds.frequency}</span>
                </div>
                <div>
                  <span className="text-[var(--muted)] block">Features</span>
                  <span className="font-medium">{ds.features}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-[var(--muted)] block">Used for</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {ds.use.split(', ').map((taskName) => {
                      const taskId = TASK_NAME_TO_ID[taskName];
                      const colorVar = taskId ? `var(${TASK_COLOR_VAR[taskId] || '--color-task-ltf'})` : 'var(--accent)';
                      return (
                        <span
                          key={taskName}
                          className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium"
                          style={{ backgroundColor: `color-mix(in srgb, ${colorVar} 15%, transparent)`, color: colorVar }}
                        >
                          {taskName}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold">Looking for metric definitions?</h3>
          <p className="text-xs text-[var(--muted)] mt-1">
            Our metrics glossary provides formulas, variables, and optimization directions for MSE, MAE, SMAPE, MASE, OWA, Accuracy, and F1 Score.
          </p>
        </div>
        <Link
          href="/metrics"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[var(--accent)] text-white text-sm font-medium hover:opacity-90 transition-opacity shrink-0"
        >
          <span>Open Glossary</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
