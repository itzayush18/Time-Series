"use client";

import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
} from "react";
import Link from "next/link";
import { Check, FileText, Loader2, Upload, X } from "lucide-react";
import TiptapEditor from "@/components/admin/TiptapEditor";
import UploadStandards from "@/components/account/UploadStandards";
import {
  api,
  datasetSubmissionApi,
  modelSubmissionApi,
  errorMessage,
  type DatasetSubmission,
  type ModelSubmission,
  type StoredFileRead,
  type TaskConfig,
} from "@/services/api";
import { taskLabel } from "@/lib/tasks";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";

type Draft = {
  name: string;
  description: string;
  domain: string;
  frequency: string;
  series: string;
  variables: string;
  license: string;
  citation: string;
  doi: string;
  homepage: string;
  paperUrl: string;
  paperTitle: string;
  codeUrl: string;
  authors: string;
  year: string;
  tags: string;
  tasks: string[];
  content: string;
};
function initialDraft(model?: ModelSubmission): Draft {
  return {
    name: model?.name ?? "",
    description: model?.description ?? "",
    domain: "",
    frequency: "Hourly",
    series: "1",
    variables: "1",
    license: "",
    citation: "",
    doi: "",
    homepage: "",
    paperUrl: model?.paper_url ?? "",
    paperTitle: model?.paper_title ?? "",
    codeUrl: model?.github_url ?? "",
    authors: model?.authors?.join(", ") ?? "",
    year: model?.publication_year?.toString() ?? "",
    tags: model?.tags?.join(", ") ?? "",
    tasks: [...(model?.supported_tasks ?? [])].sort(),
    content: model?.content ?? "",
  };
}
function Field({
  label,
  children,
  help,
}: {
  label: string;
  children: ReactElement<{ id?: string }>;
  help?: string;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="content-label">
        {label}
      </label>
      {cloneElement(children, { id })}
      {help && <p className="mt-2 text-xs leading-5 text-slate-500">{help}</p>}
    </div>
  );
}
const list = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
function url(value: string, label: string) {
  const text = value.trim();
  if (!text) return undefined;
  try {
    if (["http:", "https:"].includes(new URL(text).protocol)) return text;
  } catch {
    /* Show a field-specific message below. */
  }
  throw new Error(`${label} must start with http:// or https://.`);
}

export default function SubmissionForm({
  kind,
  model,
  onDatasetSubmitted,
  onModelSubmitted,
  onCancel,
  onBusyChange,
  onDirtyChange,
}: {
  kind: "dataset" | "model";
  model?: ModelSubmission;
  onDatasetSubmitted?: (submission: DatasetSubmission) => void;
  onModelSubmitted?: (submission: ModelSubmission) => void;
  onCancel?: () => void;
  onBusyChange?: (value: boolean) => void;
  onDirtyChange?: (value: boolean) => void;
}) {
  const [draft, setDraft] = useState(() => initialDraft(model));
  const [baseline, setBaseline] = useState(() => initialDraft(model));
  const [file, setFile] = useState<StoredFileRead | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadName, setUploadName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [tasks, setTasks] = useState<{
    items: TaskConfig[];
    loading: boolean;
    error: boolean;
  }>({ items: [], loading: true, error: false });
  const [taskRevision, setTaskRevision] = useState(0);
  const pending = useRef(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const isModel = kind === "model";
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(baseline) ||
    file !== null ||
    uploading;
  useUnsavedChanges(dirty);
  useEffect(() => {
    onBusyChange?.(busy || uploading);
  }, [busy, uploading, onBusyChange]);
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  useEffect(() => {
    let active = true;
    api
      .getTaskConfigs()
      .then((items) => {
        if (active) setTasks({ items, loading: false, error: false });
      })
      .catch(() => {
        if (active) setTasks({ items: [], loading: false, error: true });
      });
    return () => {
      active = false;
    };
  }, [taskRevision]);
  const normalize = useCallback((original: string, content: string) => {
    setDraft((value) =>
      value.content === original ? { ...value, content } : value,
    );
    setBaseline((value) =>
      value.content === original ? { ...value, content } : value,
    );
  }, []);
  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setError("");
  };
  const input = (
    key: Exclude<keyof Draft, "tasks">,
    label: string,
    type = "text",
    required = false,
    placeholder?: string,
  ) => (
    <Field label={label}>
      <input
        type={type}
        required={required}
        className="content-input"
        value={draft[key]}
        onChange={(event) => update(key, event.target.value)}
        placeholder={placeholder}
        maxLength={key === "name" ? (isModel ? 128 : 255) : key === "domain" ? 255 : undefined}
        min={type === "number" ? (key === "year" ? 1800 : 1) : undefined}
        max={
          type === "number" ? (key === "year" ? 2200 : 2000000000) : undefined
        }
        step={type === "number" ? 1 : undefined}
      />
    </Field>
  );
  const upload = async (chosen: File | undefined) => {
    if (!chosen || uploading) return;
    setUploadError("");
    const limit = (isModel ? 2 : 500) * 1024 * 1024;
    const supported = isModel ? /\.py$/i : /\.(csv|tsv|parquet|json|zip|tar\.gz|tgz|h5|npz|nc|txt)$/i;
    if (!supported.test(chosen.name)) {
      setUploadError("Choose one of the file formats listed below.");
      return;
    }
    if (chosen.size === 0 || chosen.size > limit) {
      setUploadError(`Choose a nonempty file at most ${isModel ? "2" : "500"} MiB.`);
      return;
    }
    setUploading(true);
    setUploadName(chosen.name);
    try {
      const uploaded = await (isModel
        ? modelSubmissionApi.uploadFile(chosen, draft.tasks)
        : datasetSubmissionApi.uploadFile(chosen));
      setFile(uploaded);
    } catch (err) {
      setUploadError(errorMessage(err, "The upload failed. Please try again."));
    } finally {
      setUploading(false);
    }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending.current || uploading) return;
    if (!draft.name.trim() || (!isModel && !draft.domain.trim())) {
      setError("Enter a name" + (isModel ? "." : " and a domain."));
      return;
    }
    if (tasks.loading || tasks.error || draft.tasks.length === 0) {
      setError(
        "Select at least one supported task. If the task list is unavailable, retry loading it first.",
      );
      return;
    }
    if (isModel && !/^[A-Za-z0-9][A-Za-z0-9 _.\-]{0,127}$/.test(draft.name.trim())) {
      setError("Model names must be 1–128 letters, digits, spaces, dots, underscores or hyphens, starting with a letter or digit.");
      return;
    }
    if (
      !isModel &&
      (![draft.series, draft.variables].every(
        (value) =>
          value.trim() &&
          Number.isSafeInteger(Number(value)) &&
          Number(value) >= 1 &&
          Number(value) <= 2000000000,
      ) ||
        !draft.frequency.trim())
    ) {
      setError(
        "Enter a frequency and positive whole-number series and variable counts.",
      );
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const common = {
        name: draft.name.trim(),
        description: draft.description.trim() || undefined,
        authors: list(draft.authors),
        tags: list(draft.tags),
        publication_year: draft.year ? Number(draft.year) : undefined,
        paper_url: url(draft.paperUrl, "Paper link"),
        supported_tasks: draft.tasks,
        content: draft.content,
        file_uuid: file?.uuid,
      };
      if (isModel) {
        const payload = {
          ...common,
          paper_title: draft.paperTitle.trim() || undefined,
          github_url: url(draft.codeUrl, "Code link"),
        };
        const result = model
          ? await modelSubmissionApi.updateSubmission(model.uuid, payload)
          : await modelSubmissionApi.submitProposal(payload);
        setBaseline(draft);
        setFile(null);
        onModelSubmitted?.(result);
      } else {
        const result = await datasetSubmissionApi.submitProposal({
          ...common,
          domain: draft.domain.trim(),
          frequency: draft.frequency.trim(),
          time_series_count: Number(draft.series),
          variables_count: Number(draft.variables),
          license: draft.license.trim() || undefined,
          citation: draft.citation.trim() || undefined,
          doi: draft.doi.trim() || undefined,
          homepage: url(draft.homepage, "Homepage"),
        });
        setBaseline(draft);
        setFile(null);
        onDatasetSubmitted?.(result);
      }
    } catch (err) {
      setError(
        errorMessage(
          err,
          "Your submission could not be saved. Your draft is still here; please try again.",
        ),
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  const taskNames = [
    ...new Set([
      ...tasks.items.map((task) => task.name),
      ...(model?.supported_tasks ?? []),
    ]),
  ];
  const taskPicker = (
    <div>
      <h3 className="content-label">
        Supported tasks
      </h3>
      {tasks.loading ? (
        <p role="status" className="text-xs text-slate-500">
          Loading tasks…
        </p>
      ) : tasks.error ? (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800"
        >
          The task list could not be loaded.
          <button
            type="button"
            className="ml-2 font-semibold underline"
            onClick={() => {
              setTasks((value) => ({ ...value, loading: true, error: false }));
              setTaskRevision((value) => value + 1);
            }}
          >
            Try again
          </button>
        </div>
      ) : taskNames.length ? (
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Supported tasks"
        >
          {taskNames.map((name) => (
            <label
              key={name}
              className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs ${draft.tasks.includes(name) ? "border-amber-300 bg-amber-50 text-amber-900" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}
            >
              <input
                type="checkbox"
                className="accent-amber-600"
                checked={draft.tasks.includes(name)}
                onChange={(event) =>
                  update(
                    "tasks",
                    event.target.checked
                      ? [...draft.tasks, name].sort()
                      : draft.tasks.filter((item) => item !== name),
                  )
                }
              />
              {taskLabel(name)}
            </label>
          ))}
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          No tasks are currently available.
        </p>
      )}
      <p className="mt-2 text-xs leading-5 text-slate-500">
        {isModel
          ? "Choose the tasks supported by this model. Reviewers can verify this selection."
          : "Choose at least one task this dataset is intended to support."}
      </p>
    </div>
  );
  return (
    <form onSubmit={submit} aria-busy={busy || uploading} className="space-y-6">
      {error && (
        <div
          ref={errorRef}
          role="alert"
          tabIndex={-1}
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700 outline-none"
        >
          {error}
        </div>
      )}
      <fieldset disabled={busy} className="min-w-0 space-y-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="mb-5 text-sm font-semibold">
            {isModel ? "Model details" : "Dataset details"}
          </h2>
          <div className="space-y-5">
            <div className={`grid gap-5 ${!isModel ? "sm:grid-cols-2" : ""}`}>
              {input(
                "name",
                isModel ? "Model name" : "Dataset name",
                "text",
                true,
              )}
              {!isModel &&
                input(
                  "domain",
                  "Domain",
                  "text",
                  true,
                  "Energy, healthcare, climate…",
                )}
            </div>
            <Field label="Description">
              <textarea
                className="content-input min-h-24 resize-y"
                value={draft.description}
                onChange={(event) => update("description", event.target.value)}
                placeholder={
                  isModel
                    ? "Describe the model and the problem it addresses."
                    : "Describe the dataset and what it measures."
                }
              />
            </Field>
            {!isModel && (
              <div className="grid gap-5 sm:grid-cols-3">
                {input(
                  "frequency",
                  "Frequency",
                  "text",
                  true,
                  "Hourly, daily, irregular…",
                )}
                {input("series", "Number of series", "number", true)}
                {input("variables", "Number of variables", "number", true)}
              </div>
            )}
            {taskPicker}
          </div>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-sm font-semibold">
            {isModel ? "Model file" : "Dataset file"}
            <span className="ml-2 text-xs font-normal text-slate-400">
              Optional
            </span>
          </h2>
          <p className="mb-4 mt-2 text-xs leading-6 text-slate-500">
            {isModel
              ? "Attach Python source, up to 2 MiB. We check syntax and the model interface without executing your code."
              : "Attach a dataset, up to 500 MiB. We check format-specific structure and report the exact inspection scope."}
          </p>
          <UploadStandards kind={kind} tasks={draft.tasks} report={file?.upload_checks} />
          <label className="content-label" htmlFor={`submission-file-${kind}`}>
            {model?.file ? "Replace the current file" : "Choose a file"}
          </label>
          <input
            id={`submission-file-${kind}`}
            aria-label={isModel ? "Upload model file" : "Upload dataset file"}
            type="file"
            accept={
              isModel
                ? ".py"
                : ".csv,.tsv,.parquet,.json,.zip,.tar.gz,.tgz,.h5,.npz,.nc,.txt"
            }
            disabled={uploading}
            onChange={(event) => {
              const chosen = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              void upload(chosen);
            }}
            className="block w-full min-w-0 rounded-lg border border-slate-200 p-2 text-xs text-slate-500 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-200"
          />
          {uploading && (
            <p
              role="status"
              className="mt-3 flex items-center gap-2 break-all text-xs text-slate-500"
            >
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              Uploading and checking {uploadName}…
            </p>
          )}
          {uploadError && (
            <p role="alert" className="mt-3 text-xs leading-5 text-red-700">
              {uploadError}{(file || model?.file) && " Your previous attachment is still selected."}
            </p>
          )}
          {(file || model?.file) && (
            <div className="mt-4 flex min-w-0 items-center gap-3 rounded-lg bg-slate-50 p-3">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" />
              <div className="min-w-0 flex-1">
                <p className="break-all text-xs font-medium text-slate-700">
                  {(file || model?.file)?.original_filename}
                </p>
                <p className="mt-1 text-[10px] text-slate-500">
                  {file ? "Checked and ready to attach" : "Current attachment · rechecked when you submit"}
                </p>
              </div>
              {file && (
                <button
                  type="button"
                  aria-label="Remove uploaded file"
                  onClick={() => {
                    setFile(null);
                    setUploadError("");
                  }}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </section>
        <details className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <summary className="cursor-pointer text-sm font-semibold text-slate-700">
            Research details{" "}
            <span className="ml-2 text-xs font-normal text-slate-400">
              Optional
            </span>
          </summary>
          <div className="mt-6 space-y-5">
            {isModel && input("paperTitle", "Paper title")}
            <div className="grid gap-5 sm:grid-cols-2">
              {input("paperUrl", "Paper link", "url", false, "https://…")}
              {isModel
                ? input(
                    "codeUrl",
                    "Code link",
                    "url",
                    false,
                    "https://github.com/…",
                  )
                : input("homepage", "Homepage", "url", false, "https://…")}
              {input(
                "authors",
                "Authors",
                "text",
                false,
                "Comma-separated names",
              )}
              {input("year", "Publication year", "number")}
              {input("tags", "Tags", "text", false, "Comma-separated tags")}
              {!isModel &&
                input(
                  "license",
                  "License",
                  "text",
                  false,
                  "License provided by the dataset author",
                )}
              {!isModel && input("doi", "DOI")}
            </div>
            {!isModel && (
              <>
                <Field label="Citation">
                  <textarea
                    rows={3}
                    className="content-input resize-y"
                    value={draft.citation}
                    onChange={(event) => update("citation", event.target.value)}
                  />
                </Field>
              </>
            )}
          </div>
        </details>
        <details
          open={Boolean(model?.content)}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        >
          <summary className="cursor-pointer text-sm font-semibold text-slate-700">
            Documentation{" "}
            <span className="ml-2 text-xs font-normal text-slate-400">
              Optional
            </span>
          </summary>
          <p className="mb-5 mt-4 text-xs leading-6 text-slate-500">
            Add a formatted guide for reviewers and the public page. You can
            preview the formatting before submitting.
          </p>
          <TiptapEditor
            content={draft.content}
            onChange={(value) => update("content", value)}
            onNormalize={normalize}
            disabled={busy}
            placeholder="Describe the data, method and how it should be used…"
          />
        </details>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
          <p role="status" className="text-xs text-slate-500">
            {busy
              ? "Saving your submission…"
              : dirty
                ? "Draft · not submitted"
                : model
                  ? "No changes yet"
                  : "Submissions are reviewed before publication."}
          </p>
          <div className="flex items-center gap-2">
            {onCancel ? (
              <button
                type="button"
                onClick={onCancel}
                className="content-button"
              >
                Cancel
              </button>
            ) : (
              <Link
                href={`/account?tab=${isModel ? "models" : "datasets"}`}
                className="content-button"
              >
                Cancel
              </Link>
            )}
            <button
              type="submit"
              disabled={
                busy ||
                uploading ||
                (Boolean(model) && !dirty) ||
                tasks.loading || tasks.error || taskNames.length === 0
              }
              className="content-button content-button-primary"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : model ? (
                <Check className="h-4 w-4" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {busy
                ? "Submitting…"
                : model
                  ? "Submit update"
                  : isModel
                    ? "Submit model"
                    : "Submit dataset"}
            </button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}
