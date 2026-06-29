'use client';

import React from 'react';
import { Compass, ChevronRight } from 'lucide-react';

export default function ETTh1Page() {
  return (
    <div className="space-y-6">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">
        <Compass className="h-3.5 w-3.5 text-primary" />
        <span>Datasets</span>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span className="text-slate-800">ETTh1</span>
      </div>

      {/* Main Glassmorphic Article Container */}
      <article className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-10 shadow-lg shadow-slate-100/50 max-w-4xl mx-auto animate-fade-in">
        <div className="guide-content prose prose-slate max-w-none text-slate-600">
          <h1 className="text-3xl font-black mb-8 mt-4 text-slate-900 border-b border-slate-200 pb-3 tracking-tight">ETTh1 (Electricity Transformer Temperature)</h1>

          <hr className="border-slate-200 my-8" />

          <h2>1. Introduction</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            The ETTh1 dataset is a cornerstone benchmark in the time series machine learning community. Originating from the energy sector, it was created to help researchers develop models that can monitor the health and efficiency of electrical grids. Because transformers are critical infrastructure, predicting their operating temperature is vital for preventing overloads and avoiding power outages.
          </p>

          <hr className="border-slate-200 my-8" />

          <h2>2. What the Dataset Contains</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            ETTh1 consists of two years of data collected from an electricity transformer in China, recorded at 1-hour intervals. The dataset is multivariate and contains seven distinct features:
          </p>
          <ul className="my-4 space-y-1">
            <li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">
              <strong className="font-extrabold text-slate-900">One Target Variable:</strong> Oil Temperature, which acts as the primary indicator of the transformer's condition.
            </li>
            <li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">
              <strong className="font-extrabold text-slate-900">Six Power Load Features:</strong> These measure different variations of electrical load (e.g., High Useful Load, High Useless Load, Low Useful Load), representing the power dynamics that impact the transformer's temperature.
            </li>
          </ul>

          <hr className="border-slate-200 my-8" />

          <h2>3. Why This Dataset is Important</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            ETTh1 provides a perfect testbed for evaluating time series models because it exhibits complex, real-world temporal patterns. It features both short-term daily fluctuations and long-term seasonal trends. By testing models on this dataset, researchers can determine how well an architecture captures a mix of immediate volatility and broader, long-term cycles.
          </p>

          <hr className="border-slate-200 my-8" />

          <h2>4. Commonly Used Tasks</h2>
          <ul className="my-4 space-y-2">
            <li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">
              <strong className="font-extrabold text-slate-900">Forecasting:</strong> This is the primary use case for ETTh1. It is heavily utilized for long-term forecasting, where models are tasked with predicting transformer temperatures hundreds of hours into the future (e.g., predicting 96, 192, 336, or 720 hours ahead).
            </li>
            <li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">
              <strong className="font-extrabold text-slate-900">Classification:</strong> Classification is not commonly associated with this dataset, as the data consists of continuous numerical values without distinct category labels.
            </li>
            <li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">
              <strong className="font-extrabold text-slate-900">Imputation:</strong> While mostly used for forecasting, ETTh1 is sometimes used to test missing data recovery (imputation) techniques, simulating scenarios where grid sensors temporarily fail.
            </li>
            <li className="ml-6 list-disc pl-1 mb-1.5 text-slate-600 text-sm">
              <strong className="font-extrabold text-slate-900">Anomaly Detection:</strong> This is a secondary but highly relevant task. Researchers occasionally use ETTh1 to identify sudden, abnormal spikes in temperature or power load that could indicate equipment malfunction.
            </li>
          </ul>

          <hr className="border-slate-200 my-8" />

          <h2>5. Research Applications & Benchmarking</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            ETTh1 is widely considered a mandatory benchmark for modern time series forecasting papers. Researchers frequently use it to evaluate new architectures—especially deep learning models and Transformers—to prove their efficiency in processing long sequences of historical data. If a new forecasting model is developed, it is almost guaranteed to be tested on ETTh1 to prove its merit.
          </p>

          <hr className="border-slate-200 my-8" />

          <h2>6. Key Characteristics & Advantages</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            The main advantage of ETTh1 is its clear, interpretable multi-variate structure. Models are forced to learn cross-channel dependencies—meaning they must figure out how changes in the six power load features directly influence the target oil temperature. It is large enough to train complex neural networks but small enough to iterate on quickly.
          </p>
        </div>
      </article>
    </div>
  );
}
