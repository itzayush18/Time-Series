"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { evaluationApi, errorMessage, type EvaluationJob, type EvaluationRecipe, type ModelSubmission } from "@/services/api";
import { taskLabel, taskSlug } from "@/lib/tasks";

export default function EvaluationPanel({ submission }: { submission: ModelSubmission }) {
  const [recipes, setRecipes] = useState<EvaluationRecipe[]>([]);
  const [jobs, setJobs] = useState<EvaluationJob[]>([]);
  const [task, setTask] = useState("");
  const [dataset, setDataset] = useState("");
  const [recipeId, setRecipeId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [details, setDetails] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        const [catalogue, history] = await Promise.all([evaluationApi.recipes(), evaluationApi.jobs(submission.uuid)]);
        if (active) { setRecipes(catalogue); setJobs(history); setError(""); }
      } catch (err) {
        if (active) setError(errorMessage(err, "Could not load evaluations"));
      } finally {
        if (active) { setLoading(false); timer = setTimeout(refresh, 10000); }
      }
    };
    void refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [submission.uuid]);
  const available = recipes.filter(r => submission.supported_tasks?.includes(r.task));
  const datasets = [...new Set(available.filter(r => r.task === task).map(r => r.dataset))];
  const choices = available.filter(r => r.task === task && r.dataset === dataset);
  const selected = choices.find(r => r.id === recipeId);
  const canQueue = submission.approval_status === "approved" && !!submission.file_uuid;
  const inputClass = "w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900";
  const act = async (action: () => Promise<EvaluationJob>) => {
    setBusy(true); setError(""); setMessage("");
    try {
      const job = await action();
      setJobs(previous => [job, ...previous.filter(j => j.uuid !== job.uuid)]);
      setMessage(job.status === "cancelled" ? "Evaluation cancelled." : job.status === "succeeded" ? "Evaluation approved and metrics published." : job.status === "rejected" ? "Evaluation rejected; no metrics published." : job.status === "awaiting_review" ? "Results are awaiting admin review before publication." : "Evaluation queued or already active. The GPU worker will collect it automatically.");
    } catch (err) { setError(errorMessage(err, "Evaluation request failed")); }
    finally { setBusy(false); }
  };
  return <section className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-900">
    <h3 className="font-semibold">GPU evaluation</h3>
    <p className="text-sm text-slate-600">Choose a dataset and fixed evaluation settings. Completed results stay private until an admin reviews and approves them for publication. The uploaded Python file must implement TSL’s Model(configs) interface for the selected task.</p>
    {!canQueue && <p className="text-sm">Approve this submission with an uploaded model file to queue an evaluation.</p>}
    {canQueue && <div className="space-y-3">
      <label className="block text-sm">Task<select className={inputClass} value={task} onChange={e => { setTask(e.target.value); setDataset(""); setRecipeId(""); }}>
        <option value="">Select task</option>{[...new Set(available.map(r => r.task))].map(t => <option key={t} value={t}>{taskLabel(t)}</option>)}
      </select></label>
      <label className="block text-sm">Dataset<select className={inputClass} value={dataset} disabled={!task} onChange={e => { setDataset(e.target.value); setRecipeId(""); }}>
        <option value="">Select dataset</option>{datasets.map(d => <option key={d}>{d}</option>)}
      </select></label>
      <label className="block text-sm">Evaluation settings<select className={inputClass} value={recipeId} disabled={!dataset} onChange={e => setRecipeId(e.target.value)}>
        <option value="">Select recipe</option>{choices.map(r => <option key={r.id} value={r.id}>Lookback {String(r.config.seq_len)} · horizon {String(r.config.pred_len)}{r.task === "imputation" ? ` · mask ${r.config.mask_rate}` : ""} · {String(r.config.features)} · {r.id.slice(0, 8)}</option>)}
      </select></label>
      {selected && <details className="text-xs"><summary className="cursor-pointer">Review fixed settings (TimesNet reference recipe)</summary><pre className="max-h-52 overflow-auto p-2">{JSON.stringify(selected.config, null, 2)}</pre></details>}
      <button type="button" disabled={busy || !selected} onClick={() => void act(() => evaluationApi.enqueue(submission.uuid, recipeId))} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Sending…" : "Send to GPU worker"}</button>
    </div>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
    {loading ? <p className="text-sm">Loading evaluations…</p> : !jobs.length ? <p className="text-sm text-slate-500">No evaluations requested yet.</p> : <ul className="space-y-2">{jobs.map(job => <li key={job.uuid} className="rounded-lg border bg-white p-3 text-sm">
      <div className="flex flex-wrap justify-between gap-2"><strong>{taskLabel(job.task)} · {job.dataset}</strong><span>{job.status === "queued" ? "Queued — waiting for worker" : job.status === "running" ? "Evaluating on GPU" : job.status === "awaiting_review" ? "Awaiting result approval" : job.status === "succeeded" ? "Published" : job.status}</span></div>
      <p className="mt-1 text-xs text-slate-500">{new Date(job.created_at).toLocaleString()} · attempt {job.attempts} · {job.uuid.slice(0, 8)}</p>
      {job.error && <p className="mt-2 text-red-700">{job.error}</p>}
      {job.metrics && <dl className="mt-2 flex flex-wrap gap-4">{Object.entries(job.metrics).map(([name, value]) => <div key={name}><dt className="text-xs text-slate-500">{name}</dt><dd>{value.toPrecision(6)}</dd></div>)}</dl>}
      {job.run_id && <p className="mt-2 break-all text-xs text-slate-500">Run: {job.run_id}</p>}
      {job.review_notes && <p className="mt-2">Review: {job.review_notes}</p>}
      {job.metrics && <details className="mt-2"><summary className="cursor-pointer" onClick={() => {
        if (!details[job.uuid]) void evaluationApi.details(job.uuid).then(value => setDetails(previous => ({ ...previous, [job.uuid]: JSON.stringify(value, null, 2) }))).catch(err => setError(errorMessage(err, "Could not load run provenance")));
      }}>Inspect configuration and provenance</summary><pre className="max-h-64 overflow-auto text-xs">{details[job.uuid] ?? "Loading…"}</pre></details>}
      {job.status === "awaiting_review" && <div className="mt-3 space-y-2">
        <label className="block text-xs">Result review notes<textarea className={inputClass} maxLength={2000} value={notes[job.uuid] ?? ""} onChange={e => setNotes(previous => ({ ...previous, [job.uuid]: e.target.value }))} /></label>
        <div className="flex gap-4"><button type="button" disabled={busy || !canQueue} className="rounded bg-indigo-600 px-3 py-2 text-white disabled:opacity-50" onClick={() => void act(() => evaluationApi.review(job.uuid, "approved", notes[job.uuid]))}>Approve results and publish</button><button type="button" disabled={busy} className="text-red-700 underline" onClick={() => void act(() => evaluationApi.review(job.uuid, "rejected", notes[job.uuid]))}>Reject results</button></div>
      </div>}
      {job.status === "succeeded" && <div className="mt-2 flex gap-4"><Link className="text-indigo-700 underline" href={`/leaderboard/${taskSlug(job.task)}`}>Task leaderboard</Link><Link className="text-indigo-700 underline" href="/leaderboard/overall">Overall leaderboard</Link></div>}
      {["queued", "running"].includes(job.status) && <button type="button" disabled={busy} className="mt-2 text-red-700 underline" onClick={() => void act(() => evaluationApi.cancel(job.uuid))}>Cancel evaluation</button>}
      {canQueue && ["failed", "cancelled", "rejected"].includes(job.status) && <button type="button" disabled={busy} className="mt-2 text-indigo-700 underline" onClick={() => void act(() => evaluationApi.enqueue(submission.uuid, job.recipe_id))}>Retry evaluation</button>}
    </li>)}</ul>}
  </section>;
}
