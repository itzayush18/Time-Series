'use client';

import React from 'react';
import { Compass, ChevronRight } from 'lucide-react';

export default function WeatherDatasetPage() {
  return (
    <div className="space-y-6">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">
        <Compass className="h-3.5 w-3.5 text-primary" />
        <span>Datasets</span>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span className="text-slate-800">Weather</span>
      </div>

      {/* Main Glassmorphic Article Container */}
      <article className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-10 shadow-lg shadow-slate-100/50 max-w-4xl mx-auto animate-fade-in">
        <div className="guide-content prose prose-slate max-w-none text-slate-600">
          <h1 className="text-3xl font-black mb-8 mt-4 text-slate-900 border-b border-slate-200 pb-3 tracking-tight">Weather (Max Planck Institute Dataset)</h1>

          <hr className="border-slate-200 my-8" />

          <h2>1. Introduction</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            The Weather dataset is a highly popular, multivariate time series dataset that captures detailed meteorological observations. Forecasting the weather is notoriously difficult due to the chaotic and dynamic nature of atmospheric patterns. This dataset provides a rigorous challenge for machine learning models trying to make sense of complex environmental data.
          </p>

          <hr className="border-slate-200 my-8" />

          <h2>2. What the Dataset Contains</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            This dataset contains exactly one year of meteorological data collected from a weather station at the Max Planck Institute for Biogeochemistry in Germany. Unlike hourly datasets, this data is recorded at a high-frequency 10-minute interval. It is highly dimensional, containing 21 distinct features, including air temperature, atmospheric pressure, relative humidity, wind speed, and precipitation.
          </p>

          <hr className="border-slate-200 my-8" />

          <h2>3. Why This Dataset is Important</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            Weather data is inherently noisy, non-stationary, and influenced by a multitude of interacting environmental factors. This dataset is crucial for testing a model's robustness. It helps researchers understand if a model can distinguish true underlying atmospheric patterns from random environmental noise without simply memorizing the training data.
          </p>

          <hr className="border-slate-200 my-8" />

          <h2>4. Commonly Used Tasks</h2>
          <ul className="my-4 space-y-2">
            <li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">
              <strong className="font-extrabold text-slate-900">Forecasting:</strong> This is the dominant task. The Weather dataset is standard for long-term multivariate forecasting, where models attempt to predict the future states of all 21 variables simultaneously rather than just a single target.
            </li>
            <li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">
              <strong className="font-extrabold text-slate-900">Classification:</strong> Similar to ETTh1, classification is not commonly associated with this dataset because the meteorological indicators are continuous variables, not discrete classes.
            </li>
            <li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">
              <strong className="font-extrabold text-slate-900">Imputation:</strong> A very frequent secondary use case. Because real-world weather sensors often experience downtime or transmission errors, researchers actively use this dataset to evaluate how well models can fill in the gaps of missing sensor readings.
            </li>
            <li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">
              <strong className="font-extrabold text-slate-900">Anomaly Detection:</strong> Occasionally used to detect extreme, out-of-the-ordinary weather events or sudden sensor malfunctions in a dense data stream.
            </li>
          </ul>

          <hr className="border-slate-200 my-8" />

          <h2>5. Research Applications & Benchmarking</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            The Weather dataset is usually benchmarked alongside ETTh1 to test a model's ability to generalize. While ETTh1 tests energy data, the Weather dataset tests meteorological data. Researchers rely on it to benchmark the computational efficiency of their models, as processing 21 variables at a 10-minute frequency over a long historical window requires highly optimized machine learning architectures.
          </p>

          <hr className="border-slate-200 my-8" />

          <h2>6. Key Characteristics & Advantages</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            The standout characteristic of the Weather dataset is its high dimensionality (21 features) combined with its high frequency (10-minute intervals). This density forces models to handle complex, overlapping correlations between many variables at once. It is a highly respected dataset for proving that a time series model scales well to larger, more complex real-world systems.
          </p>
        </div>
      </article>
    </div>
  );
}
