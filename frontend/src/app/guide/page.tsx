'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  Compass, 
  Activity, 
  TrendingUp, 
  Database, 
  Layers, 
  Clock, 
  ArrowRight, 
  BookOpen, 
  AlertCircle,
  FileCode,
  LineChart,
  HelpCircle as InfoIcon,
  Sliders,
  Globe,
  Cpu,
  Waves
} from 'lucide-react';

// Core categories for the guide
type TabType = 'concepts' | 'tasks' | 'datasets' | 'simulator';

export default function TimeSeriesGuide() {
  const [activeTab, setActiveTab] = useState<TabType>('concepts');
  
  // Interactive Simulator States
  const [simLookback, setSimLookback] = useState<number>(96);
  const [simHorizon, setSimHorizon] = useState<number>(96);

  const tasksInfo = [
    {
      id: 'long_term_forecasting',
      name: 'Long-Term Forecasting',
      icon: TrendingUp,
      metric: 'MSE / MAE',
      description: 'Predicting values far into the future given a historical lookback window. This is highly critical for capacity planning, energy scheduling, and long-range weather analysis.',
      details: 'Evaluations typically test prediction horizons (H) of 96, 192, 336, and 720 steps. Models must capture multi-scale periodic patterns without accumulating error compoundings over long paths.',
      datasetExamples: 'ETT, Weather, Traffic, ECL, Exchange',
      mathFormulation: 'Input: X ∈ R^{L × D} → Output: Ŷ ∈ R^{H × D} (where H ≥ 96)',
      colorTheme: 'blue'
    },
    {
      id: 'short_term_forecasting',
      name: 'Short-Term Forecasting',
      icon: Clock,
      metric: 'SMAPE / MASE / OWA',
      description: 'Predicting immediately adjacent values in the near horizon. Widely applied in high-frequency trading, real-time load management, and immediate routing optimization.',
      details: 'Often measured using scale-independent metrics like SMAPE to ensure stable evaluations across series with high scale variances, MASE, or OWA (Overall Weighted Average) relative to the Naive2 baseline.',
      datasetExamples: 'M4 Dataset (Hourly, Daily, Weekly, Monthly)',
      mathFormulation: 'Input: X ∈ R^{L × D} → Output: Ŷ ∈ R^{H × D} (where H is small, e.g., 24)',
      colorTheme: 'emerald'
    },
    {
      id: 'imputation',
      name: 'Imputation',
      icon: Layers,
      metric: 'MSE / MAE',
      description: 'Reconstructing or filling in missing values within historical time series sequences. This is essential for repairing corrupted sensor datasets or transmission packet losses.',
      details: 'Evaluation hides random portions of the series (e.g., 12.5%, 25%, 50%) and measures the model\'s reconstruction quality. Requires deep understanding of bi-directional temporal contexts.',
      datasetExamples: 'ETT, Weather, ECL',
      mathFormulation: 'Input: X_masked ∈ R^{L × D} → Output: X_reconstructed ∈ R^{L × D}',
      colorTheme: 'amber'
    },
    {
      id: 'classification',
      name: 'Classification',
      icon: FileCode,
      metric: 'Accuracy',
      description: 'Assigning a discrete category label to an entire time series snippet. Key examples include ECG heartbeat classification, gesture recognition, and machinery wear detection.',
      details: 'Tests model representation capabilities, verifying if the architecture can extract distinct shapelets or frequency features that separate different physical states or behaviors.',
      datasetExamples: 'UEA Multivariate Time Series Archive (30 datasets)',
      mathFormulation: 'Input: X ∈ R^{L × D} → Output: c ∈ {1, 2, ..., K}',
      colorTheme: 'purple'
    },
    {
      id: 'anomaly_detection',
      name: 'Anomaly Detection',
      icon: AlertCircle,
      metric: 'F1-Score',
      description: 'Identifying outlier observations or anomalous subsequences in a continuous streaming dataset. Commonly used in cybersecurity, fraud monitoring, and industrial system health checks.',
      details: 'Calculated using precision, recall, and F1-score. Evaluation often employs point-adjustment strategies where if a single segment of a contiguous anomaly is flagged, the entire block is considered detected.',
      datasetExamples: 'SMD, MSL, PSM, SWAT',
      mathFormulation: 'Input: X ∈ R^{L × D} → Output: A ∈ {0, 1}^L (binary anomaly labels)',
      colorTheme: 'rose'
    }
  ];

  const datasetsInfo = [
    {
      name: 'ETT (Electricity Transformer Temperature)',
      frequency: 'Hourly (ETTh1, ETTh2) & 15-Minute (ETTm1, ETTm2)',
      features: '7 (Multivariate)',
      description: 'Collected from electricity transformers, tracking oil temperature and six indicator loads. A standard benchmark for capturing complex daily and seasonal thermodynamics.',
      primaryUse: 'Long-Term Forecasting, Imputation'
    },
    {
      name: 'ECL (Electricity Consuming Load)',
      frequency: 'Hourly',
      features: '321 (High-Dimensional Multivariate)',
      description: 'Tracks the hourly electricity consumption (kWh) of 321 clients. Represents a highly challenging high-dimensional setup with diverse consumer behaviors.',
      primaryUse: 'Long-Term Forecasting, Imputation'
    },
    {
      name: 'Weather',
      frequency: '10-Minute',
      features: '21 (Multivariate)',
      description: 'Contains 21 meteorological indicators (air temperature, humidity, pressure, wind direction) across the USA. Characterized by strong physical constraints and multi-cycle seasonality.',
      primaryUse: 'Long-Term Forecasting, Imputation, Anomaly Detection'
    },
    {
      name: 'Traffic',
      frequency: 'Hourly',
      features: '862 (High-Dimensional Multivariate)',
      description: 'Measures road occupancy rates (between 0 and 1) from sensors on San Francisco bay area freeways. Highly structured spatial correlation coupled with temporal rush hour cycles.',
      primaryUse: 'Long-Term Forecasting'
    },
    {
      name: 'Exchange',
      frequency: 'Daily',
      features: '8 (Multivariate)',
      description: 'Contains daily exchange rates of 8 major currencies (Australia, Canada, Euro, Japan, etc.). Lacks periodic seasonality and is dominated by market noise, testing robustness against overfitting.',
      primaryUse: 'Long-Term Forecasting'
    },
    {
      name: 'UEA Archive',
      frequency: 'Varies',
      features: 'Variable (Multivariate Sequences)',
      description: 'A curated collection of 30 datasets spanning diverse applications (medical scans, motion analysis, sound waves). Evaluates general representation learning.',
      primaryUse: 'Classification'
    }
  ];

  // Simulator helper text/warnings
  const simulatorAnalysis = useMemo(() => {
    const ratio = simHorizon / simLookback;
    let title = 'Standard Long-Term Setup';
    let difficulty = 'Moderate';
    let color = 'text-blue-500';
    let description = 'This is the standard baseline setup in current research. The lookback and horizon match. Models like PatchTST and iTransformer excel here by projecting the entire horizon directly.';

    if (simHorizon === 24) {
      title = 'Near-Term / Short-Term Forecasting';
      difficulty = 'Low';
      color = 'text-emerald-500';
      description = 'Short-term projection. Models are highly dependent on the very last few time steps. Auto-regressive linear baselines (like DLinear) or MLPs are highly efficient and competitive.';
    } else if (ratio > 3) {
      title = 'Extreme Extrapolation';
      difficulty = 'Very High';
      color = 'text-rose-500';
      description = `The prediction horizon (${simHorizon} steps) is significantly longer than the historical context (${simLookback} steps). Auto-regressive models will suffer from catastrophic error accumulation. Multi-scale direct mixing models (e.g. TimeMixer) are highly recommended.`;
    } else if (ratio < 0.5) {
      title = 'Context-Rich Forecasting';
      difficulty = 'Low to Moderate';
      color = 'text-purple-500';
      description = 'You have a large historical context relative to the horizon. Transformers that exploit long-range attention (like PatchTST) perform very well here since they can scan multiple historical cycles to spot correlations.';
    }

    return { title, difficulty, color, description, ratio: ratio.toFixed(2) };
  }, [simLookback, simHorizon]);

  return (
    <div className="space-y-12 max-w-5xl mx-auto pb-16">
      
      {/* Sleek Glassmorphic Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card/60 backdrop-blur-md p-8 md:p-12 shadow-xl">
        <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-indigo-500/5 to-transparent pointer-events-none" />
        <div className="relative z-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-bold uppercase tracking-wider">
            <Compass className="h-4 w-4" />
            <span>Platform Reference & Manual</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight text-foreground leading-none">
            Deep Time Series <br />
            <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-violet-400 bg-clip-text text-transparent">Analysis Handbook</span>
          </h1>
          <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
            Welcome to the Time Series Leaderboard Platform guide. Time series data is ubiquitous across finance, climate science, energy grids, and IoT systems. This page details what makes sequential modeling unique, how our evaluation tasks are structured, and how we score leading machine learning architectures.
          </p>
        </div>
      </div>

      {/* Styled Tab Bar Navigation */}
      <div className="flex border-b border-border/80 gap-1.5 overflow-x-auto pb-px">
        {(['concepts', 'tasks', 'datasets', 'simulator'] as TabType[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-3 border-b-2 text-xs font-black uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
              activeTab === tab
                ? 'border-primary text-primary font-black'
                : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
            }`}
          >
            {tab === 'concepts' && '1. Core Concepts'}
            {tab === 'tasks' && '2. Benchmark Tasks'}
            {tab === 'datasets' && '3. Datasets'}
            {tab === 'simulator' && '4. Horizon Simulator'}
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      <div className="space-y-8 animate-fade-in">
        
        {/* Tab 1: Core Concepts */}
        {activeTab === 'concepts' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              
              {/* Introduction to TS */}
              <div className="md:col-span-7 bg-card border border-border/80 rounded-2xl p-6 md:p-8 space-y-5 shadow-sm">
                <h2 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2.5">
                  <LineChart className="h-5.5 w-5.5 text-primary" />
                  <span>The Nature of Time Series Data</span>
                </h2>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                  A <strong>time series</strong> is a sequence of data points recorded at successive, chronological time intervals. Unlike standard tabular datasets where observations are assumed to be independent and identically distributed (i.e. independent rows), time series data contains intrinsic, ordered dependencies where past observations directly influence future outcomes.
                </p>
                <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                  Deep Learning models have revolutionized this domain by transitioning from classical statistical formulations (e.g. ARIMA, Prophet) to multi-scale temporal modeling (e.g. TimesNet) and patch-based attention architectures (e.g. PatchTST).
                </p>
                
                {/* Stationarity Callout */}
                <div className="bg-amber-500/5 border border-amber-500/20 p-4 rounded-xl flex gap-3.5 mt-4">
                  <InfoIcon className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <span className="font-bold text-foreground text-xs block">The Challenge of Non-Stationarity</span>
                    <p className="text-muted-foreground text-[11px] leading-normal">
                      Real-world time series constantly undergo distribution shifts. The mean and variance changes over time, caused by external events, shifts in user demand, or seasonal cycles. Models must employ specialized layers (such as RevIN - Reversible Instance Normalization) to normalize the inputs and denormalize predictions.
                    </p>
                  </div>
                </div>
              </div>

              {/* Core Components Grid */}
              <div className="md:col-span-5 bg-card border border-border/80 rounded-2xl p-6 md:p-8 space-y-6 shadow-sm">
                <h2 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2.5">
                  <Waves className="h-5.5 w-5.5 text-primary" />
                  <span>Classical Decompositions</span>
                </h2>
                <p className="text-xs text-muted-foreground leading-normal">
                  Standard analytical frameworks decompose a raw time series signal $Y_t$ into distinct constituents:
                </p>
                <div className="space-y-3.5">
                  <div className="bg-muted/40 p-3.5 rounded-xl border border-border/30">
                    <span className="font-bold text-foreground text-xs block mb-0.5">1. Trend-Cycle ($T_t$)</span>
                    <span className="text-muted-foreground text-[11px]">The long-term upward, downward, or stable direction.</span>
                  </div>
                  <div className="bg-muted/40 p-3.5 rounded-xl border border-border/30">
                    <span className="font-bold text-foreground text-xs block mb-0.5">2. Seasonality ($S_t$)</span>
                    <span className="text-muted-foreground text-[11px]">Periodic fluctuations repeating over fixed cycles (e.g., weekly energy demand).</span>
                  </div>
                  <div className="bg-muted/40 p-3.5 rounded-xl border border-border/30">
                    <span className="font-bold text-foreground text-xs block mb-0.5">3. Residuals / Irregular ($I_t$)</span>
                    <span className="text-muted-foreground text-[11px]">Unpredictable noise remaining after filtering trend and seasonal elements.</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modeling Lifecycle Flow */}
            <div className="bg-card border border-border/80 rounded-2xl p-6 md:p-8 space-y-6 shadow-sm">
              <h3 className="text-lg font-black text-foreground tracking-tight flex items-center gap-2">
                <Cpu className="h-5 w-5 text-primary" />
                <span>The Deep Learning Time Series Evaluation Pipeline</span>
              </h3>
              <p className="text-xs text-muted-foreground leading-normal">
                How time series algorithms are trained, evaluated, and ranked consistently:
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
                <div className="bg-muted/40 p-4.5 rounded-xl border border-border/30 relative">
                  <div className="absolute -top-3.5 left-4 bg-primary text-primary-foreground text-[10px] font-black rounded-full h-7 w-7 flex items-center justify-center">1</div>
                  <span className="font-bold text-foreground text-xs block mt-1.5 mb-1">Sliding Window Slicing</span>
                  <span className="text-muted-foreground text-[11px] leading-relaxed">Inputs are sliced into a context lookback window of length $L$ to predict future horizon $H$.</span>
                </div>
                <div className="bg-muted/40 p-4.5 rounded-xl border border-border/30 relative">
                  <div className="absolute -top-3.5 left-4 bg-primary text-primary-foreground text-[10px] font-black rounded-full h-7 w-7 flex items-center justify-center">2</div>
                  <span className="font-bold text-foreground text-xs block mt-1.5 mb-1">Instance Normalization</span>
                  <span className="text-muted-foreground text-[11px] leading-relaxed">Normalizes each sample to mean 0 and variance 1 to combat non-stationarity distribution shifts.</span>
                </div>
                <div className="bg-muted/40 p-4.5 rounded-xl border border-border/30 relative">
                  <div className="absolute -top-3.5 left-4 bg-primary text-primary-foreground text-[10px] font-black rounded-full h-7 w-7 flex items-center justify-center">3</div>
                  <span className="font-bold text-foreground text-xs block mt-1.5 mb-1">Deep Feature Learning</span>
                  <span className="text-muted-foreground text-[11px] leading-relaxed">Models map patched sequences (PatchTST) or multi-scale 2D structures (TimesNet) to high-dim latent space.</span>
                </div>
                <div className="bg-muted/40 p-4.5 rounded-xl border border-border/30 relative">
                  <div className="absolute -top-3.5 left-4 bg-primary text-primary-foreground text-[10px] font-black rounded-full h-7 w-7 flex items-center justify-center">4</div>
                  <span className="font-bold text-foreground text-xs block mt-1.5 mb-1">Denormalization & Loss</span>
                  <span className="text-muted-foreground text-[11px] leading-relaxed">The target outputs are scaled back to actual range, and loss is calculated via standardized MSE or MAE.</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Benchmark Tasks */}
        {activeTab === 'tasks' && (
          <div className="space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-xl font-black text-foreground tracking-tight">The 5 Leaderboard Tasks</h2>
              <p className="text-muted-foreground text-xs mt-1 leading-normal">
                Click on the links below to view active leaderboard evaluations for each distinct deep learning time series challenge.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6">
              {tasksInfo.map((task) => {
                const Icon = task.icon;
                
                // Color maps
                const colorMap: Record<string, { border: string, bg: string, badgeBg: string, solidBg: string }> = {
                  blue: { border: 'border-blue-500/30', bg: 'bg-blue-500/[0.04]', badgeBg: 'bg-blue-500/10 text-blue-400 border-blue-500/20', solidBg: 'bg-blue-500' },
                  emerald: { border: 'border-emerald-500/30', bg: 'bg-emerald-500/[0.04]', badgeBg: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', solidBg: 'bg-emerald-500' },
                  amber: { border: 'border-amber-500/30', bg: 'bg-amber-500/[0.04]', badgeBg: 'bg-amber-500/10 text-amber-400 border-amber-500/20', solidBg: 'bg-amber-500' },
                  purple: { border: 'border-purple-500/30', bg: 'bg-purple-500/[0.04]', badgeBg: 'bg-purple-500/10 text-purple-400 border-purple-500/20', solidBg: 'bg-purple-500' },
                  rose: { border: 'border-rose-500/30', bg: 'bg-rose-500/[0.04]', badgeBg: 'bg-rose-500/10 text-rose-400 border-rose-500/20', solidBg: 'bg-rose-500' }
                };

                const colors = colorMap[task.colorTheme];

                return (
                  <div 
                    key={task.id}
                    className={`${colors.bg} border ${colors.border} rounded-2xl p-6 md:p-8 hover:shadow-lg transition-all duration-300 relative group overflow-hidden`}
                  >
                    <div className={`absolute top-0 left-0 w-full h-1 ${colors.solidBg}`} />
                    
                    <div className="flex flex-col md:flex-row gap-6">
                      {/* Icon */}
                      <div className="shrink-0">
                        <div className={`p-3.5 rounded-2xl ${colors.solidBg} text-white shadow-md`}>
                          <Icon className="h-6 w-6" />
                        </div>
                      </div>

                      {/* Content */}
                      <div className="flex-1 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div>
                            <h3 className="text-lg font-black text-foreground tracking-tight">
                              {task.name}
                            </h3>
                            <span className="text-[10px] text-muted-foreground font-semibold">TASK ID: <code className="font-mono text-foreground bg-muted px-1.5 py-0.5 rounded border border-border/30">{task.id}</code></span>
                          </div>
                          
                          {/* Primary Metric Badge */}
                          <div className="sm:text-right shrink-0">
                            <span className={`inline-flex items-center gap-1.5 text-xs font-black px-3.5 py-1.5 rounded-xl ${colors.badgeBg} border`}>
                              <Activity className="h-3.5 w-3.5" />
                              <span>Primary: {task.metric}</span>
                            </span>
                          </div>
                        </div>

                        <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
                          {task.description}
                        </p>

                        {/* Detailed Math & Context Table */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                          <div className="bg-muted/40 p-4 rounded-xl border border-border/30 text-xs">
                            <span className="font-bold text-foreground block mb-1">Mathematical Setup</span>
                            <code className="text-primary font-mono text-[11px] block select-all">{task.mathFormulation}</code>
                            <span className="text-[10px] text-muted-foreground block mt-1.5 leading-normal">
                              {task.details}
                            </span>
                          </div>
                          <div className="bg-muted/40 p-4 rounded-xl border border-border/30 text-xs flex flex-col justify-between">
                            <div>
                              <span className="font-bold text-foreground block mb-1">Standard Benchmarks</span>
                              <span className="text-muted-foreground leading-relaxed block text-[11px]">
                                {task.datasetExamples}
                              </span>
                            </div>
                            <div className="pt-4">
                              <Link 
                                href={`/leaderboard/${task.id}`}
                                className="inline-flex items-center gap-1.5 text-xs font-black text-primary hover:opacity-85 hover:underline transition-all cursor-pointer"
                              >
                                <span>Explore {task.name} Leaderboard</span>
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
          </div>
        )}

        {/* Tab 3: Datasets */}
        {activeTab === 'datasets' && (
          <div className="space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-xl font-black text-foreground tracking-tight">Leaderboard Benchmark Datasets</h2>
              <p className="text-muted-foreground text-xs mt-1 leading-normal">
                Our leaderboard models are validated across various open-source time-series records. Below is an overview of the key datasets used.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {datasetsInfo.map((dataset) => (
                <div 
                  key={dataset.name}
                  className="bg-card border border-border/80 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <h3 className="text-sm font-black text-foreground flex items-center gap-2">
                      <Globe className="h-4.5 w-4.5 text-primary" />
                      <span>{dataset.name}</span>
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {dataset.description}
                    </p>
                  </div>
                  
                  <div className="border-t border-border/50 pt-4 mt-4 grid grid-cols-2 gap-4 text-[11px]">
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Frequency</span>
                      <span className="font-bold text-foreground mt-0.5 block">{dataset.frequency}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Features</span>
                      <span className="font-bold text-foreground mt-0.5 block">{dataset.features}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Primary Evaluation Task</span>
                      <span className="inline-flex items-center gap-1 mt-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-[10px] font-bold">
                        {dataset.primaryUse}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Horizon Simulator */}
        {activeTab === 'simulator' && (
          <div className="space-y-6">
            <div className="max-w-2xl">
              <h2 className="text-xl font-black text-foreground tracking-tight">Interactive Lookback/Horizon Simulator</h2>
              <p className="text-muted-foreground text-xs mt-1 leading-normal">
                Time series models use a historical context sequence (Lookback) to forecast a future sequence (Horizon). Slide the variables below to understand difficulty levels and architecture recommendations.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              {/* Controls Column */}
              <div className="md:col-span-5 bg-card border border-border/80 rounded-2xl p-6 md:p-8 space-y-6 shadow-sm">
                <h3 className="text-sm font-black text-foreground flex items-center gap-2">
                  <Sliders className="h-4.5 w-4.5 text-primary" />
                  <span>Configure Window Slices</span>
                </h3>

                {/* Lookback Slider */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Historical Lookback ($L$):</span>
                    <span className="font-black text-foreground font-mono">{simLookback} steps</span>
                  </div>
                  <input
                    type="range"
                    min="24"
                    max="720"
                    step="24"
                    value={simLookback}
                    onChange={(e) => setSimLookback(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                    <span>24 (Short)</span>
                    <span>336</span>
                    <span>720 (Long)</span>
                  </div>
                </div>

                {/* Horizon Slider */}
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">Forecast Horizon ($H$):</span>
                    <span className="font-black text-foreground font-mono">{simHorizon} steps</span>
                  </div>
                  <input
                    type="range"
                    min="24"
                    max="720"
                    step="24"
                    value={simHorizon}
                    onChange={(e) => setSimHorizon(parseInt(e.target.value))}
                    className="w-full h-1.5 bg-muted rounded-lg appearance-none cursor-pointer accent-primary"
                  />
                  <div className="flex justify-between text-[10px] text-muted-foreground font-mono">
                    <span>24 (Short)</span>
                    <span>336</span>
                    <span>720 (Long)</span>
                  </div>
                </div>

                {/* Math Specs */}
                <div className="border-t border-border/50 pt-4 text-xs space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Extrapolation Ratio ($H/L$):</span>
                    <span className="font-bold text-foreground font-mono">{simulatorAnalysis.ratio}x</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Estimated Setup Difficulty:</span>
                    <span className={`font-black uppercase tracking-wider ${simulatorAnalysis.color}`}>
                      {simulatorAnalysis.difficulty}
                    </span>
                  </div>
                </div>
              </div>

              {/* Display/Analysis Column */}
              <div className="md:col-span-7 space-y-6">
                
                {/* Visual Window Preview */}
                <div className="bg-card border border-border/80 rounded-2xl p-6 shadow-sm space-y-4">
                  <h4 className="text-xs uppercase font-black tracking-widest text-muted-foreground">Visual Timeline Slicing</h4>
                  
                  <div className="flex flex-col gap-2 pt-2">
                    {/* Lookback bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                        <span>Past (Historical Context)</span>
                        <span>{simLookback} steps</span>
                      </div>
                      <div className="h-6.5 w-full bg-blue-500/10 rounded-lg border border-blue-500/30 overflow-hidden flex items-center px-3 relative">
                        <div className="absolute top-0 left-0 h-full bg-blue-500/20" style={{ width: `${(simLookback/720) * 100}%` }} />
                        <span className="text-[10px] font-bold text-blue-400 relative z-10">Lookback Window (Input X)</span>
                      </div>
                    </div>

                    {/* Horizon bar */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-muted-foreground">
                        <span>Future (Predictions)</span>
                        <span>{simHorizon} steps</span>
                      </div>
                      <div className="h-6.5 w-full bg-emerald-500/10 rounded-lg border border-emerald-500/30 overflow-hidden flex items-center px-3 relative">
                        <div className="absolute top-0 left-0 h-full bg-emerald-500/20" style={{ width: `${(simHorizon/720) * 100}%` }} />
                        <span className="text-[10px] font-bold text-emerald-400 relative z-10">Forecast Horizon (Prediction Y)</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Analysis Report */}
                <div className="bg-card border border-border/80 rounded-2xl p-6 shadow-sm space-y-3">
                  <span className="text-[10px] uppercase font-black tracking-widest text-muted-foreground block">
                    Scenario Analysis: {simulatorAnalysis.title}
                  </span>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {simulatorAnalysis.description}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Glossary CTA Block */}
      <div className="bg-gradient-to-r from-blue-600/10 to-indigo-600/10 border border-blue-500/20 rounded-2xl p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-md">
        <div className="space-y-2.5 max-w-xl">
          <h3 className="text-lg font-black text-foreground tracking-tight flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            <span>Looking for detailed mathematical definitions?</span>
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            We provide an interactive Metrics Glossary showing the formulas, variables, and optimization directions for standard metrics like MSE, MAE, SMAPE, MASE, OWA, Accuracy, and F1 Score.
          </p>
        </div>
        <Link 
          href="/metrics"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-primary text-primary-foreground font-black text-xs hover:bg-primary/95 transition-all shadow-md shadow-primary/10 cursor-pointer self-start sm:self-auto uppercase tracking-wider shrink-0"
        >
          <span>Open Metrics Glossary</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

    </div>
  );
}
