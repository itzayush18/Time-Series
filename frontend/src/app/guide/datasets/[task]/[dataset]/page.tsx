'use client';

import React, { useEffect, useState } from 'react';
import { Compass, ChevronRight, Info, Database, Loader2, AlertCircle } from 'lucide-react';
import { useParams } from 'next/navigation';
import { api, DatasetRead } from '@/services/api';

// ─── Benchmark tables (static) ────────────────────────────────────────────────

const datasetBenchmarks = [
  { task: 'Forecasting (Long-term)', dataset: 'ETTm1, ETTm2', features: 7, horizons: '{96, 192, 336, 720}', size: '(34465, 11521, 11521)', info: 'Electricity (15 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'ETTh1, ETTh2', features: 7, horizons: '{96, 192, 336, 720}', size: '(8545, 2881, 2881)', info: 'Electricity (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Electricity', features: 321, horizons: '{96, 192, 336, 720}', size: '(18317, 2633, 5261)', info: 'Electricity (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Traffic', features: 862, horizons: '{96, 192, 336, 720}', size: '(12185, 1757, 3509)', info: 'Transportation (Hourly)' },
  { task: 'Forecasting (Long-term)', dataset: 'Weather', features: 21, horizons: '{96, 192, 336, 720}', size: '(36792, 5271, 10540)', info: 'Weather (10 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'Exchange', features: 8, horizons: '{96, 192, 336, 720}', size: '(5120, 665, 1422)', info: 'Exchange Rate (Daily)' },
  { task: 'Forecasting (Long-term)', dataset: 'ILI', features: 7, horizons: '{24, 36, 48, 60}', size: '(617, 74, 170)', info: 'Illness (Weekly)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS03', features: 358, horizons: '{12, 24, 48, 96}', size: '(15724, 5241, 5243)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS04', features: 307, horizons: '{12, 24, 48, 96}', size: '(10172, 3391, 3395)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS07', features: 883, horizons: '{12, 24, 48, 96}', size: '(16911, 5637, 5644)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Long-term)', dataset: 'PEMS08', features: 170, horizons: '{12, 24, 48, 96}', size: '(10690, 3569, 3574)', info: 'Transportation (5 mins)' },
  { task: 'Forecasting (Short-term)', dataset: 'M4 Yearly', features: 1, horizons: '6', size: '(23000, -, -)', info: 'Misc. (Yearly)' },
  { task: 'Forecasting (Short-term)', dataset: 'M4 Quarterly', features: 1, horizons: '8', size: '(24000, -, -)', info: 'Misc. (Quarterly)' },
  { task: 'Forecasting (Short-term)', dataset: 'M4 Monthly', features: 1, horizons: '18', size: '(48000, -, -)', info: 'Misc. (Monthly)' },
  { task: 'Forecasting (Short-term)', dataset: 'M4 Weekly', features: 1, horizons: '13', size: '(359, -, -)', info: 'Misc. (Weekly)' },
  { task: 'Forecasting (Short-term)', dataset: 'M4 Daily', features: 1, horizons: '14', size: '(4227, -, -)', info: 'Misc. (Daily)' },
  { task: 'Forecasting (Short-term)', dataset: 'M4 Hourly', features: 1, horizons: '48', size: '(414, -, -)', info: 'Misc. (Hourly)' },
  { task: 'Imputation', dataset: 'ETTh1, ETTh2', features: 7, horizons: '{12.5%, 25%, 37.5%, 50%}', size: '(8545, 2881, 2881)', info: 'Electricity (Hourly)' },
  { task: 'Imputation', dataset: 'ETTm1, ETTm2', features: 7, horizons: '{12.5%, 25%, 37.5%, 50%}', size: '(34465, 11521, 11521)', info: 'Electricity (15 mins)' },
  { task: 'Imputation', dataset: 'Electricity', features: 321, horizons: '{12.5%, 25%, 37.5%, 50%}', size: '(18317, 2633, 5261)', info: 'Electricity (Hourly)' },
  { task: 'Imputation', dataset: 'Weather', features: 21, horizons: '{12.5%, 25%, 37.5%, 50%}', size: '(36792, 5271, 10540)', info: 'Weather (10 mins)' },
  { task: 'Classification (UEA)', dataset: 'EthanolConcentration', features: 3, horizons: '4 classes', size: '(261, 0, 263)', info: 'Spectroscopy' },
  { task: 'Classification (UEA)', dataset: 'FaceDetection', features: 144, horizons: '2 classes', size: '(5890, 0, 3524)', info: 'MEG Brainwaves' },
  { task: 'Classification (UEA)', dataset: 'Handwriting', features: 3, horizons: '26 classes', size: '(150, 0, 850)', info: 'Motion Capture' },
  { task: 'Classification (UEA)', dataset: 'Heartbeat', features: 61, horizons: '2 classes', size: '(204, 0, 205)', info: 'Audio (PCG)' },
  { task: 'Classification (UEA)', dataset: 'JapaneseVowels', features: 12, horizons: '9 classes', size: '(270, 0, 370)', info: 'Audio (LPC)' },
  { task: 'Classification (UEA)', dataset: 'PEMS-SF', features: 963, horizons: '7 classes', size: '(267, 0, 173)', info: 'Transportation' },
  { task: 'Classification (UEA)', dataset: 'SelfRegulationSCP1', features: 6, horizons: '2 classes', size: '(268, 0, 293)', info: 'EEG (BCI)' },
  { task: 'Classification (UEA)', dataset: 'SelfRegulationSCP2', features: 7, horizons: '2 classes', size: '(200, 0, 180)', info: 'EEG (BCI)' },
  { task: 'Classification (UEA)', dataset: 'SpokenArabicDigits', features: 13, horizons: '10 classes', size: '(6599, 0, 2199)', info: 'Audio (MFCC)' },
  { task: 'Classification (UEA)', dataset: 'UWaveGestureLibrary', features: 3, horizons: '8 classes', size: '(120, 0, 320)', info: 'Motion Capture' },
  { task: 'Anomaly Detection', dataset: 'SMD', features: 38, horizons: 'Point anomalies', size: '(566724, -, 708420)', info: 'Server Metrics' },
  { task: 'Anomaly Detection', dataset: 'MSL', features: 55, horizons: 'Point anomalies', size: '(44653, -, 73729)', info: 'Spacecraft Telemetry' },
  { task: 'Anomaly Detection', dataset: 'SMAP', features: 25, horizons: 'Point anomalies', size: '(108146, -, 427617)', info: 'Spacecraft Telemetry' },
  { task: 'Anomaly Detection', dataset: 'SWaT', features: 51, horizons: 'Point anomalies', size: '(396000, -, 449919)', info: 'Water Treatment' },
  { task: 'Anomaly Detection', dataset: 'PSM', features: 25, horizons: 'Point anomalies', size: '(105984, -, 87841)', info: 'Server Metrics' },
];

// ─── Name formatters ──────────────────────────────────────────────────────────

function formatTaskName(str: string): string {
  if (!str) return '';
  return str.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function formatDatasetName(str: string): string {
  if (!str) return '';
  const classificationMapping: Record<string, string> = {
    'ethanol-concentration': 'EthanolConcentration',
    'face-detection': 'FaceDetection',
    'handwriting': 'Handwriting',
    'heartbeat': 'Heartbeat',
    'japanese-vowels': 'JapaneseVowels',
    'pems-sf': 'PEMS-SF',
    'selfregulationscp1': 'SelfRegulationSCP1',
    'selfregulationscp2': 'SelfRegulationSCP2',
    'spokenarabicdigits': 'SpokenArabicDigits',
    'uwavegesturelibrary': 'UWaveGestureLibrary',
    'smd': 'SMD', 'msl': 'MSL', 'smap': 'SMAP', 'swat': 'SWaT', 'psm': 'PSM',
    'pemso3': 'PEMS03', 'pemso4': 'PEMS04', 'pemso7': 'PEMS07', 'pemso8': 'PEMS08',
    'electricity': 'ECL',
  };
  const lower = str.toLowerCase();
  if (classificationMapping[lower]) return classificationMapping[lower];
  const upper = str.toUpperCase();
  if (upper === 'ETTM1' || upper === 'ETTM2') return upper.slice(0, 3) + upper.slice(3).toLowerCase();
  if (upper === 'ETTH1' || upper === 'ETTH2') return upper.slice(0, 3) + upper.slice(3).toLowerCase();
  if (lower.startsWith('m4-')) return 'M4-' + lower.slice(3).charAt(0).toUpperCase() + lower.slice(4);
  if (lower === 'traffic') return 'Traffic';
  if (lower === 'weather') return 'Weather';
  if (lower === 'exchange') return 'Exchange';
  if (lower === 'ili') return 'ILI';
  return str.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function isRowCurrent(itemDatasetName: string, dataset: string): boolean {
  let normItem = itemDatasetName.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/o/g, '0');
  let normDataset = dataset.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/o/g, '0');
  if (normItem.includes(normDataset)) return true;
  if (normDataset === 'electricity' && normItem.includes('ecl')) return true;
  if (normDataset === 'ecl' && normItem.includes('electricity')) return true;
  return false;
}

function getBenchmarkTaskFilter(task: string) {
  if (task === 'long-term-forecasting') return 'Forecasting (Long-term)';
  if (task === 'short-term-forecasting') return 'Forecasting (Short-term)';
  if (task === 'imputation') return 'Imputation';
  if (task === 'classification') return 'Classification (UEA)';
  if (task === 'anomaly-detection') return 'Anomaly Detection';
  return null;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function DatasetDetailPage() {
  const params = useParams();
  const task = typeof params.task === 'string' ? params.task : Array.isArray(params.task) ? params.task[0] : '';
  const dataset = typeof params.dataset === 'string' ? params.dataset : Array.isArray(params.dataset) ? params.dataset[0] : '';

  const cleanTask = formatTaskName(task);
  const cleanDataset = formatDatasetName(dataset);
  // Resolve dataset name for API lookup (e.g. 'electricity' slug -> 'ECL' in DB)
  const datasetApiName = cleanDataset;

  const [datasetRecord, setDatasetRecord] = useState<DatasetRead | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!task || !dataset) { setLoading(false); return; }
    setLoading(true);
    setError(false);
    api.getDatasetByName(datasetApiName)
      .then(setDatasetRecord)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [datasetApiName, task, dataset]);

  // Fire content-ready event for sidebar heading re-index
  useEffect(() => {
    if (!datasetRecord?.content) return;
    const t = setTimeout(() => {
      window.dispatchEvent(new CustomEvent('guide:content-ready'));
    }, 80);
    return () => clearTimeout(t);
  }, [datasetRecord]);

  const taskFilter = getBenchmarkTaskFilter(task);
  const filteredBenchmarks = taskFilter ? datasetBenchmarks.filter(b => b.task === taskFilter) : [];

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

      {/* Main article */}
      <article className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-10 shadow-lg shadow-slate-100/50 max-w-4xl mx-auto animate-fade-in">
        <div className="guide-content prose prose-slate max-w-none text-slate-600">
          {/* Dataset header */}
          <div className="flex items-center gap-3 mb-6 mt-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-slate-900 leading-none my-0 tracking-tight">
                {datasetRecord?.name || cleanDataset}
              </h1>
              <span className="text-xs font-bold text-amber-500 tracking-wider uppercase block mt-1">{cleanTask} Task Dataset</span>
            </div>
          </div>

          <hr className="border-slate-100 my-6" />

          {/* Benchmark table */}
          {filteredBenchmarks.length > 0 && (
            <div className="mt-4 space-y-4">
              <div className="flex items-center gap-2 text-slate-800">
                <Info className="h-4 w-4 text-amber-500" />
                <h3 className="text-base font-bold my-0">{cleanTask} Benchmark Datasets</h3>
              </div>
              <p className="text-sm text-slate-500 my-0">
                Standard datasets used for evaluating {cleanTask.toLowerCase()} models.
                The current dataset is highlighted.
              </p>
              <div className="overflow-x-auto rounded-xl border border-slate-200 mt-6 shadow-sm">
                <table className="w-full text-left text-sm text-slate-600 whitespace-nowrap">
                  <thead className="bg-[#0c1730] text-white font-semibold">
                    <tr>
                      <th className="px-4 py-3">Task</th>
                      <th className="px-4 py-3">Dataset</th>
                      <th className="px-4 py-3 text-center">Features</th>
                      <th className="px-4 py-3">Horizons / Classes</th>
                      <th className="px-4 py-3">Dataset Size</th>
                      <th className="px-4 py-3">Information</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {filteredBenchmarks.map((item, idx) => {
                      const active = isRowCurrent(item.dataset, dataset);
                      return (
                        <tr key={idx} className={`hover:bg-slate-50 transition-colors ${active ? 'bg-amber-50/40' : ''}`}>
                          <td className={`px-4 py-3 font-medium text-slate-800 ${active ? 'border-l-4 border-l-amber-500 pl-3' : ''}`}>
                            {item.task}
                          </td>
                          <td className="px-4 py-3">
                            <span className={active ? 'font-bold text-slate-900' : ''}>{item.dataset}</span>
                            {active && (
                              <span className="ml-2 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-800">Active</span>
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

          {/* Dynamic rich content from DB */}
          <div className="mt-10">
            {loading ? (
              <div className="flex items-center gap-3 text-slate-400 py-8">
                <Loader2 className="h-5 w-5 animate-spin text-amber-500" />
                <span className="text-sm">Loading dataset guide...</span>
              </div>
            ) : error ? (
              <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
                <p className="text-sm text-amber-700">
                  Dataset <strong>{cleanDataset}</strong> could not be found. Check that the backend is running.
                </p>
              </div>
            ) : !datasetRecord?.content ? (
              <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
                <p className="text-sm text-amber-700">
                  Detailed content for <strong>{cleanDataset}</strong> is not yet in the database.
                  An admin can add it from the Admin Panel.
                </p>
              </div>
            ) : (
              <div
                dangerouslySetInnerHTML={{ __html: datasetRecord.content.replace(/^<h1>.*?<\/h1>\s*<hr\s*\/?>\s*/i, '') }}
              />
            )}
          </div>

        </div>
      </article>
    </div>
  );
}