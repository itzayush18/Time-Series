'use client';

import React from 'react';
import { Compass, ChevronRight, Info, Database } from 'lucide-react';
import { useParams } from 'next/navigation';





interface DatasetDetails {
  title: string;
  introduction: string;
  contains: string[];
  importance: string;
  tasks: { name: string; desc: string }[];
  research: string;
  characteristics: string;
}


const datasetBenchmarks = [
  { task: 'Forecasting (Long-term)', dataset: 'ETTm1 / ETTm2', features: 7, horizons: '{96, 192, 336, 720}', size: '(34465, 11521, 11521)', info: 'Electricity (15 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'ETTh1 / ETTh2', features: 7, horizons: '{96, 192, 336, 720}', size: '(8545, 2881, 2881)', info: 'Electricity (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Electricity (ECL)', features: 321, horizons: '{96, 192, 336, 720}', size: '(18317, 2633, 5261)', info: 'Electricity (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Traffic', features: 862, horizons: '{96, 192, 336, 720}', size: '(12185, 1757, 3509)', info: 'Transportation (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Weather', features: 21, horizons: '{96, 192, 336, 720}', size: '(36792, 5271, 10540)', info: 'Weather (10 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'Exchange', features: 8, horizons: '{96, 192, 336, 720}', size: '(5120, 665, 1422)', info: 'Exchange Rate (Daily)' },
  { task: 'Forecasting (Long-term)', dataset: 'ILI', features: 7, horizons: '{24, 36, 48, 60}', size: '(617, 74, 170)', info: 'Illness (Weekly)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS03', features: 358, horizons: '{12, 24, 48, 96}', size: '(15724, 5241, 5243)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS04', features: 307, horizons: '{12, 24, 48, 96}', size: '(10195, 3398, 3399)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS07', features: 883, horizons: '{12, 24, 48, 96}', size: '(16934, 5644, 5646)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS08', features: 170, horizons: '{12, 24, 48, 96}', size: '(10713, 3571, 3572)', info: 'Transportation (5 mins)' },
];

const datasetDescriptions: Record<string, string> = {
  ettm1: 'Electricity Transformer Temperature dataset recorded at 15-minute intervals. It contains target oil temperature and load variables from two electricity transformers.',
  ettm2: 'Electricity Transformer Temperature dataset recorded at 15-minute intervals. It contains target oil temperature and load variables from two electricity transformers.',
  etth1: 'Electricity Transformer Temperature dataset recorded hourly. It is widely used to evaluate long-term electricity load and temperature forecasting models.',
  etth2: 'Electricity Transformer Temperature dataset recorded hourly. It is widely used to evaluate long-term electricity load and temperature forecasting models.',
  weather: 'A local climate database from the Max Planck Institute containing 21 meteorological features (e.g. temperature, humidity, pressure) recorded at 10-minute intervals.',
  electricity: 'A high-dimensional dataset containing hourly electricity consumption (ECL) records of 321 customers, reflecting long-term power grid patterns.',
  traffic: 'A high-dimensional road occupancy rate dataset measured by 862 sensors in the San Francisco Bay Area, recorded hourly.',
  exchange: 'Daily exchange rates of 8 major global currencies relative to the USD, spanning multiple years.',
  ili: 'Influenza-like illness ratios collected weekly by the CDC, representing a challenging healthcare forecasting task with low sample sizes.',
  pemso3: 'PEMS03 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 358 sensors.',
  pemso4: 'PEMS04 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 307 sensors.',
  pemso7: 'PEMS07 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 883 sensors.',
  pemso8: 'PEMS08 traffic flow data collected from California Performance of Transportation System (PeMS) at 5-minute intervals, with 170 sensors.',
};



const detailedDatasetContent: Record<string, DatasetDetails> = {
  ettm1: {
    title: 'ETTm1 (Electricity Transformer Temperature - 15-Minute)',
    introduction: "The ETTm1 dataset is the high-frequency sibling to the popular ETTh1 dataset. Originating from the same energy sector infrastructure, it was created to monitor the health and efficiency of electricity grids. While hourly data provides a good high-level overview, transformer overloads and temperature spikes can happen rapidly. ETTm1 was introduced to help models predict these critical changes at a much more granular level.",
    contains: [
      "One Target Variable: Oil Temperature, the primary indicator of the transformer's operating safety.",
      "Six Power Load Features: Measurements of electrical load (e.g., High Useful Load, High Useless Load, Low Useful Load) that dictate the power dynamics and influence the oil temperature."
    ],
    importance: "ETTm1 is crucial because it introduces a higher resolution of temporal data. Granular, 15-minute intervals capture rapid, transient changes in power load and temperature that are completely hidden when data is averaged out into hourly chunks. It challenges machine learning models to differentiate between micro-level volatility (short-term noise) and actual emerging trends.",
    tasks: [
      { name: 'Forecasting', desc: 'This is the primary use case. ETTm1 is a standard for long-term forecasting, but with a twist: predicting a few days into the future requires the model to process significantly longer sequences. For example, predicting just 24 hours ahead requires generating 96 future data points.' },
      { name: 'Classification', desc: 'As with other continuous energy datasets, classification is not commonly associated with ETTm1, as there are no distinct category labels.' },
      { name: 'Imputation', desc: 'Heavily used for missing data recovery. At the 15-minute level, sensor transmission errors or network delays are more frequent, making this a highly realistic dataset for testing imputation algorithms.' },
      { name: 'Anomaly Detection', desc: 'Highly relevant for this dataset. Micro-anomalies—such as a sudden, 15-minute power surge—are clearly visible here, making ETTm1 excellent for testing rapid anomaly detection models.' }
    ],
    research: "In time series research, ETTm1 is almost always benchmarked alongside ETTh1. Researchers use this dataset specifically to prove that their new model architectures can scale efficiently. Processing 15-minute data requires handling sequences that are four times longer than hourly data. Therefore, ETTm1 is the go-to benchmark to show that a model can handle high-frequency data without running out of memory or suffering from degraded performance.",
    characteristics: "The defining advantage of ETTm1 is its combination of high granularity and long historical context. It forces forecasting models to stretch their attention spans, requiring them to remember distant historical patterns (like weekly seasonality) while simultaneously processing very long, dense inputs of 15-minute step changes."
  },
  etth1: {
    title: 'ETTh1 (Electricity Transformer Temperature)',
    introduction: "The ETTh1 dataset is a cornerstone benchmark in the time series machine learning community. Originating from the energy sector, it was created to help researchers develop models that can monitor the health and efficiency of electrical grids. Because transformers are critical infrastructure, predicting their operating temperature is vital for preventing overloads and avoiding power outages.",
    contains: [
      "One Target Variable: Oil Temperature, which acts as the primary indicator of the transformer's condition.",
      "Six Power Load Features: These measure different variations of electrical load (e.g., High Useful Load, High Useless Load, Low Useful Load), representing the power dynamics that impact the transformer's temperature."
    ],
    importance: "ETTh1 provides a perfect testbed for evaluating time series models because it exhibits complex, real-world temporal patterns. It features both short-term daily fluctuations and long-term seasonal trends. By testing models on this dataset, researchers can determine how well an architecture captures a mix of immediate volatility and broader, long-term cycles.",
    tasks: [
      { name: 'Forecasting', desc: 'This is the primary use case for ETTh1. It is heavily utilized for long-term forecasting, where models are tasked with predicting transformer temperatures hundreds of hours into the future (e.g., predicting 96, 192, 336, or 720 hours ahead).' },
      { name: 'Classification', desc: 'Classification is not commonly associated with this dataset, as the data consists of continuous numerical values without distinct category labels.' },
      { name: 'Imputation', desc: 'While mostly used for forecasting, ETTh1 is sometimes used to test missing data recovery (imputation) techniques, simulating scenarios where grid sensors temporarily fail.' },
      { name: 'Anomaly Detection', desc: 'This is a secondary but highly relevant task. Researchers occasionally use ETTh1 to identify sudden, abnormal spikes in temperature or power load that could indicate equipment malfunction.' }
    ],
    research: "ETTh1 is widely considered a mandatory benchmark for modern time series forecasting papers. Researchers frequently use it to evaluate new architectures—especially deep learning models and Transformers—to prove their efficiency in processing long sequences of historical data. If a new forecasting model is developed, it is almost guaranteed to be tested on ETTh1 to prove its merit.",
    characteristics: "The main advantage of ETTh1 is its clear, interpretable multi-variate structure. Models are forced to learn cross-channel dependencies—meaning they must figure out how changes in the six power load features directly influence the target oil temperature. It is large enough to train complex neural networks but small enough to iterate on quickly."
  },
  weather: {
    title: 'Weather (Max Planck Institute Dataset)',
    introduction: "The Weather dataset is a highly popular, multivariate time series dataset that captures detailed meteorological observations. Forecasting the weather is notoriously difficult due to the chaotic and dynamic nature of atmospheric patterns. This dataset provides a rigorous challenge for machine learning models trying to make sense of complex environmental data.",
    contains: [
      "Meteorological Data: This dataset contains exactly one year of meteorological data collected from a weather station at the Max Planck Institute for Biogeochemistry in Germany.",
      "High-Frequency & High-Dimensional: Unlike hourly datasets, this data is recorded at a high-frequency 10-minute interval. It contains 21 distinct features, including air temperature, atmospheric pressure, relative humidity, wind speed, and precipitation."
    ],
    importance: "Weather data is inherently noisy, non-stationary, and influenced by a multitude of interacting environmental factors. This dataset is crucial for testing a model's robustness. It helps researchers understand if a model can distinguish true underlying atmospheric patterns from random environmental noise without simply memorizing the training data.",
    tasks: [
      { name: 'Forecasting', desc: 'This is the dominant task. The Weather dataset is standard for long-term multivariate forecasting, where models attempt to predict the future states of all 21 variables simultaneously rather than just a single target.' },
      { name: 'Classification', desc: 'Similar to ETTh1, classification is not commonly associated with this dataset because the meteorological indicators are continuous variables, not discrete classes.' },
      { name: 'Imputation', desc: 'A very frequent secondary use case. Because real-world weather sensors often experience downtime or transmission errors, researchers actively use this dataset to evaluate how well models can fill in the gaps of missing sensor readings.' },
      { name: 'Anomaly Detection', desc: 'Occasionally used to detect extreme, out-of-the-ordinary weather events or sudden sensor malfunctions in a dense data stream.' }
    ],
    research: "The Weather dataset is usually benchmarked alongside ETTh1 to test a model's ability to generalize. While ETTh1 tests energy data, the Weather dataset tests meteorological data. Researchers rely on it to benchmark the computational efficiency of their models, as processing 21 variables at a 10-minute frequency over a long historical window requires highly optimized machine learning architectures.",
    characteristics: "The standout characteristic of the Weather dataset is its high dimensionality (21 features) combined with its high frequency (10-minute intervals). This density forces models to handle complex, overlapping correlations between many variables at once. It is a highly respected dataset for proving that a time series model scales well to larger, more complex real-world systems."
  }
};


export default function DynamicDatasetPage() {
  const params = useParams();
  const task = params.task as string;
  const dataset = params.dataset as string;

  // Formatting helpers to display clean names
  const formatTaskName = (str: string) => {
    if (!str) return '';
    return str
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const formatDatasetName = (str: string) => {
    if (!str) return '';
    const upper = str.toUpperCase();
    if (upper.startsWith('ETTM') || upper.startsWith('ETTH')) {
      return upper.slice(0, 3) + upper.slice(3, 4).toLowerCase() + upper.slice(4);
    }
    if (upper.startsWith('PEMSO')) {
      return 'PEMSO' + str.slice(5);
    }
    if (str.toLowerCase().startsWith('m4-')) {
      return 'M4 - ' + str.slice(3).charAt(0).toUpperCase() + str.slice(4);
    }
    if (str.toLowerCase() === 'ethanol-concentration') {
      return 'EthanolConcentration';
    }
    return str
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const cleanTask = formatTaskName(task);
  const cleanDataset = formatDatasetName(dataset);
  
  const isLongTerm = task === 'long-term-forecasting';
  const desc = datasetDescriptions[dataset.toLowerCase()] || '';
  const details = detailedDatasetContent[dataset.toLowerCase()] || null;

  const isRowCurrent = (itemDatasetName: string) => {
    const normItem = itemDatasetName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normDataset = dataset.toLowerCase().replace(/[^a-z0-9]/g, '');
    
    if (normItem.includes(normDataset)) return true;
    if (normDataset === 'electricity' && normItem.includes('ecl')) return true;
    return false;
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumbs */}
      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">
        <Compass className="h-3.5 w-3.5 text-amber-500" />
        <span>Datasets</span>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span>{cleanTask}</span>
        <ChevronRight className="h-3 w-3 text-slate-400" />
        <span className="text-slate-800">{cleanDataset}</span>
      </div>

      {/* Main Glassmorphic Article Container */}
      <article className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-10 shadow-lg shadow-slate-100/50 max-w-4xl mx-auto animate-fade-in">
        <div className="guide-content prose prose-slate max-w-none text-slate-600">
          <div className="flex items-center gap-3 mb-6 mt-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight leading-none my-0">
                {cleanDataset}
              </h1>
              <span className="text-xs font-bold text-amber-500 tracking-wider uppercase block mt-1">
                {cleanTask} Task Dataset
              </span>
            </div>
          </div>
          
          <hr className="border-slate-100 my-6" />

          {desc && (
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 mb-6 text-sm text-slate-600 leading-relaxed">
              <strong>About {cleanDataset}:</strong> {desc}
            </div>
          )}
          
          {isLongTerm && (
            <div className="mt-8 space-y-4">
              <div className="flex items-center gap-2 text-slate-800">
                <Info className="h-4 w-4 text-amber-500" />
                <h3 className="text-base font-bold my-0">Long-Term Forecasting Benchmark Datasets</h3>
              </div>
              <p className="text-sm text-slate-500 my-0">
                Below is a comparison of standard datasets used for evaluating long-term forecasting models.
              </p>
              
              <div className="overflow-x-auto rounded-xl border border-slate-200 mt-6 shadow-sm">
                <table className="w-full text-left text-sm text-slate-600 whitespace-nowrap">
                  <thead className="bg-amber-500 text-white font-semibold">
                    <tr>
                      <th className="px-4 py-3">Task</th>
                      <th className="px-4 py-3">Dataset</th>
                      <th className="px-4 py-3 text-center">Features</th>
                      <th className="px-4 py-3">Series Length / Horizons</th>
                      <th className="px-4 py-3">Dataset Size</th>
                      <th className="px-4 py-3">Information</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {datasetBenchmarks.map((item, idx) => {
                      const active = isRowCurrent(item.dataset);
                      return (
                        <tr key={idx} className={`hover:bg-slate-50 transition-colors ${active ? 'bg-amber-50/40' : ''}`}>
                          <td className={`px-4 py-3 font-medium text-slate-800 ${active ? 'border-l-4 border-l-amber-500 pl-3' : ''}`}>
                            {item.task}
                          </td>
                          <td className="px-4 py-3">
                            <span className={active ? 'font-bold text-slate-900' : ''}>{item.dataset}</span>
                            {active && (
                              <span className="ml-2 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-800">
                                Active
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-center">{item.features}</td>
                          <td className="px-4 py-3">{item.horizons}</td>
                          <td className="px-4 py-3 text-slate-500">{item.size}</td>
                          <td className="px-4 py-3">{item.info}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 2. Show the Detailed Content below the table (if we have data for it) */}
          {details && (
            <div className="mt-12 space-y-8">
              <hr className="border-slate-100" />
              
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-slate-900">Introduction</h2>
                <p className="leading-relaxed">{details.introduction}</p>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900">What the Dataset Contains</h3>
                <ul className="list-disc list-inside space-y-2 marker:text-amber-500">
                  {details.contains.map((item, idx) => {
                    const [boldPart, rest] = item.split(': ');
                    return (
                      <li key={idx} className="leading-relaxed">
                        <strong className="text-slate-800">{boldPart}:</strong> {rest}
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900">Why This Dataset is Important</h3>
                <p className="leading-relaxed">{details.importance}</p>
              </div>

              <div className="space-y-4 bg-slate-50 p-6 rounded-xl border border-slate-100">
                <h3 className="text-xl font-bold text-slate-900 mt-0">Commonly Used Tasks</h3>
                <ul className="space-y-4 my-0 list-none p-0">
                  {details.tasks.map((task, idx) => (
                    <li key={idx} className="leading-relaxed">
                      <strong className="text-slate-800 block text-lg mb-1">{task.name}</strong>
                      {task.desc}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900">Research Applications & Benchmarking</h3>
                <p className="leading-relaxed">{details.research}</p>
              </div>

              <div className="space-y-4">
                <h3 className="text-xl font-bold text-slate-900">Key Characteristics & Advantages</h3>
                <p className="leading-relaxed">{details.characteristics}</p>
              </div>
            </div>
          )}

          {/* 3. Show "Empty" ONLY if there is no table AND no details */}
          {!isLongTerm && !details && (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50 mt-8">
              <Info className="h-10 w-10 text-slate-400/80 mb-3" />
              <h3 className="text-base font-bold text-slate-800 mb-1">Content Empty</h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
                The dataset profile and benchmark guide for <span className="font-semibold text-slate-600">{cleanDataset}</span> under the <span className="font-semibold text-slate-600">{cleanTask.toLowerCase()}</span> task is empty for now.
              </p>
            </div>
          )}

        </div>
      </article>
    </div>
  );
}