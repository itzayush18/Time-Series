'use client';

import React from 'react';
import { Compass, ChevronRight, Info, Database } from 'lucide-react';
import { useParams } from 'next/navigation';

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
          
          {isLongTerm ? (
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
                  <thead className="bg-slate-800 text-slate-100 font-semibold">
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
          ) : (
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
