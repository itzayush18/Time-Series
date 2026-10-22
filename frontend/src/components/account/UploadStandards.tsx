import type { UploadChecks } from "@/services/api";
import { taskLabel } from "@/lib/tasks";

const taskGuidance: Record<string, { model: string; dataset: string }> = {
  long_term_forecasting: {
    model: "Forecasting: return [batch, prediction length, output channels]. Read lengths and channel counts from configs; do not hard-code a dataset shape.",
    dataset: "Forecasting: document the timestamp column, frequency, numeric targets/features and chronological train/validation/test boundaries. Include enough history for lookback plus prediction windows.",
  },
  short_term_forecasting: {
    model: "Short-term forecasting: return the requested prediction horizon. The current recipes use M4 frequency groups and their fixed horizons.",
    dataset: "Short-term forecasting: document series IDs, frequency groups, history and future targets. Current automated recipes require the reviewed M4 layout; a new dataset needs a loader/recipe.",
  },
  imputation: {
    model: "Imputation: forward must accept a fifth positional mask argument (mask=None) and return [batch, input length, channels]. Handle masked inputs without using hidden target values.",
    dataset: "Imputation: document existing missing values and the masking convention; provide observed values usable as ground truth for the evaluation mask.",
  },
  classification: {
    model: "Classification: accept the padding mask as the second input and return class logits [batch, number of classes]. Use configs.num_class.",
    dataset: "Classification: document class labels and split membership. Current recipes use paired UEA *_TRAIN.ts and *_TEST.ts files; package these in a ZIP.",
  },
  anomaly_detection: {
    model: "Anomaly detection: return reconstructed inputs [batch, input length, channels] for the current reconstruction-based recipes.",
    dataset: "Anomaly detection: document train/test files, feature columns, timestamp alignment and test anomaly labels. Explain which label means anomalous.",
  },
};

export default function UploadStandards({ kind, tasks, report }: {
  kind: "model" | "dataset";
  tasks: string[];
  report?: UploadChecks | null;
}) {
  const model = kind === "model";
  return <div className="my-4 space-y-4 text-xs leading-6">
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <h3 className="font-semibold text-slate-800">Before you upload</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">
        {model ? <>
          <li>One UTF-8 <code>.py</code> source file, nonempty and at most 2 MiB. No weights or embedded datasets.</li>
          <li>Define a top-level <code>Model</code> class derived from <code>torch.nn.Module</code>, with <code>__init__(self, configs)</code> and <code>forward(self, x_enc, x_mark_enc, x_dec, x_mark_dec, mask=None)</code>.</li>
          <li>Use installed worker dependencies or upstream layers/utils. Extra local files, relative imports, dependency installation and network downloads are unsupported.</li>
          <li>Use a model name of 1–128 letters, digits, spaces, dots, underscores or hyphens, starting with a letter or digit. Select only tasks your model implements.</li>
          <li>Document dependencies and expected inputs/outputs. Keep training or file-writing code out of module import; the worker controls training.</li>
        </> : <>
          <li>One nonempty file, at most 500 MiB: CSV, TSV, Parquet, JSON, ZIP, TAR.GZ, TGZ, H5, NPZ, NC or TXT.</li>
          <li>CSV/TSV: UTF-8, unique nonempty headers, at least two columns and one data row, consistent row widths, fields at most 128 KiB, and no explicit NaN/Infinity values. Document empty cells and other missing-value markers.</li>
          <li>Archives: no passwords, links, duplicate paths or paths outside the archive; at most 1,000 entries, 1 GiB expanded size and 200:1 compression.</li>
          <li>Select supported tasks and enter positive series/variable counts plus the sampling frequency. Document columns, units, splits, labels, license and source.</li>
          <li>Passing file checks does not make a new dataset automatically evaluable. Admins must review its loader, evaluation recipe and storage mapping.</li>
        </>}
      </ul>
      {tasks.length > 0 && <details className="mt-3">
        <summary className="cursor-pointer font-medium text-slate-800">Requirements for your selected tasks</summary>
        <ul className="mt-2 list-disc space-y-2 pl-5">{tasks.map(task => <li key={task}><strong>{taskLabel(task)}: </strong>{taskGuidance[task]?.[kind] ?? "Document the task-specific input, output and evaluation requirements for admin review."}</li>)}</ul>
      </details>}
      <p className="mt-3 text-slate-500">A file is optional for a metadata proposal. A model cannot be sent for GPU evaluation until it has an approved file.</p>
    </div>
    {report && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
      <h3 className="font-semibold text-emerald-900">Upload checks passed</h3>
      <ul className="mt-2 list-disc pl-5 text-emerald-900">{report.checked.map(check => <li key={check}>{check}</li>)}</ul>
      <p className="mt-2 text-emerald-900">{report.scope}</p>
      <p className="mt-2 text-emerald-900">These checks describe the uploaded file and tasks selected at upload time. The file and your final task selection are checked again on submission.</p>
      {report.warnings.length > 0 && <div className="mt-3 text-amber-900"><h4 className="font-semibold">Still needs review</h4><ul className="mt-1 list-disc space-y-1 pl-5">{report.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul></div>}
    </div>}
  </div>;
}
