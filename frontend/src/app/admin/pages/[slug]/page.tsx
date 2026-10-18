"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Check, Loader2, Save } from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import TiptapEditor from "@/components/admin/TiptapEditor";
import PageLoading from "@/components/PageLoading";
import { adminApi } from "@/services/api";
import { resolveCmsPage, type CmsPage } from "@/lib/cms-pages";
import { useUnsavedChanges } from "@/lib/use-unsaved-changes";
import { guideBody } from "@/lib/guide-content";

export default function EditPageAdmin() {
  const params = useParams<{ slug: string }>();
  // Existing sidebar links encode the entire slash-separated slug as one segment.
  const slug = decodeURIComponent(params.slug);
  return (
    <AdminLayout>
      <PageEditor key={slug} slug={slug} />
    </AdminLayout>
  );
}

type Draft = {
  title: string;
  content: string;
  breadcrumb: string;
  sortOrder: number;
  published: boolean;
};
function PageEditor({ slug }: { slug: string }) {
  const [source, setSource] = useState<CmsPage | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [attempt, setAttempt] = useState(0);
  const [savedRevision, setSavedRevision] = useState(0);
  const saving = useRef(false);
  useEffect(() => {
    let active = true;
    Promise.all([
      adminApi.listPages(),
      adminApi.listTasks(),
      adminApi.listDatasets(),
    ])
      .then(async ([pages, tasks, datasets]) => {
        if (!active) return;
        let page = resolveCmsPage(slug, pages, tasks, datasets);
        if (!page) {
          setError(
            "This guide could not be found. Return to all pages and choose a guide.",
          );
          return;
        }
        // /admin/pages is a metadata-only list; fetch the document before editing.
        if (page.kind === "page") {
          const record = await adminApi.getPage(slug);
          page = { ...page, content: record.content, record };
        }
        if (!active) return;
        const initial = {
          title: page.title,
          content: guideBody(page.content, page.title),
          breadcrumb:
            page.kind === "page" ? (page.record.breadcrumb_label ?? "") : "",
          sortOrder: page.kind === "page" ? page.record.sort_order : 0,
          published:
            page.kind === "page" ? page.record.is_published !== false : true,
        };
        setSource(page);
        setDraft(initial);
        setSaved(initial);
        setError("");
      })
      .catch(() => {
        if (active) setError("We could not load this guide. Please try again.");
      });
    return () => {
      active = false;
    };
  }, [slug, attempt]);
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved);
  // The saved baseline must use the same schema serialization as the editor.
  // Undo restores that document, including normalized links, lists and tables.
  const normalize = useCallback((original: string, content: string) => {
    setDraft((value) =>
      value?.content === original ? { ...value, content } : value,
    );
    setSaved((value) =>
      value?.content === original ? { ...value, content } : value,
    );
  }, []);
  const change = (update: Partial<Draft>) => {
    setDraft((d) => d && { ...d, ...update });
    setStatus("idle");
    setError("");
  };

  const handleSave = useCallback(async () => {
    if (!source || !draft || saving.current || !dirty) return;
    if (source.kind === "page" && !draft.title.trim()) {
      setError("Please enter a page title.");
      return;
    }
    if (!Number.isSafeInteger(draft.sortOrder)) {
      setError("Sort order must be a whole number.");
      return;
    }
    saving.current = true;
    setStatus("saving");
    setError("");
    try {
      const next = { ...draft, title: draft.title.trim() };
      if (source.kind === "page") {
        const result = await adminApi.updatePage(slug, {
          title: next.title,
          content: next.content,
          breadcrumb_label: next.breadcrumb.trim(),
          sort_order: next.sortOrder,
          is_published: next.published,
        });
        next.content = guideBody(result.content, result.title);
        next.title = result.title;
        next.breadcrumb = result.breadcrumb_label ?? "";
        next.published = result.is_published !== false;
      } else if (source.kind === "task") {
        const result = await adminApi.updateTask(
          source.record.name,
          source.record.description ?? "",
          next.content,
        );
        next.content = guideBody(result.content ?? "", source.title);
      } else {
        const {
          name,
          domain,
          description,
          time_series_count,
          frequency,
          variables_count,
        } = source.record;
        const result = await adminApi.updateDataset(source.record.id, {
          name,
          domain,
          description: description ?? "",
          time_series_count,
          frequency,
          variables_count,
          content: next.content,
        });
        next.content = guideBody(result.content ?? "", source.title);
      }
      setDraft(next);
      setSaved(next);
      setSavedRevision((value) => value + 1);
      setStatus("saved");
    } catch {
      setStatus("idle");
      setError(
        "Your changes could not be saved. They are still in the editor; please try again.",
      );
    } finally {
      saving.current = false;
    }
  }, [source, draft, dirty, slug]);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("keydown", shortcut);
    };
  }, [handleSave, dirty]);

  useUnsavedChanges(dirty);

  if (!draft && !error)
    return <PageLoading label="Loading guide editor" layout="article" />;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="sticky -top-5 z-20 grid grid-cols-2 items-center gap-3 border-b border-slate-200 bg-slate-50/95 py-4 backdrop-blur sm:flex sm:justify-between">
        <Link
          href="/admin/pages"
          className="inline-flex items-center gap-2 text-sm text-slate-600"
        >
          <ArrowLeft className="h-4 w-4" />
          All pages
        </Link>
        <span
          role="status"
          className={`justify-self-end text-right text-xs sm:ml-auto ${dirty ? "text-amber-700" : "text-slate-500"}`}
        >
          {status === "saving"
            ? "Saving changes…"
            : dirty
              ? "Unsaved changes"
              : status === "saved"
                ? "All changes saved"
                : "Up to date"}
        </span>
        <div className="col-span-2 grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-3">
          {source && (
            <a
              href={`/${slug.split("/").map(encodeURIComponent).join("/")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="content-button"
              title="Opens the currently saved page"
            >
              View saved page
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={!draft || !dirty || status === "saving"}
            className="content-button content-button-primary"
          >
            {status === "saving" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : !dirty ? (
              <Check className="h-4 w-4" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {status === "saving" ? "Saving…" : dirty ? "Save changes" : "Saved"}
          </button>
        </div>
      </div>
      <header>
        <p className="content-eyebrow">Content studio</p>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
          {source?.title || "Edit guide"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {source?.kind === "dataset"
            ? "This documentation is shared wherever this dataset appears. Saving this guide keeps its catalogue facts unchanged."
            : source?.kind === "task"
              ? "Edit the public task guide here. Its name and short description are managed in Task Descriptions."
              : "Write, preview and publish your guide. The page title is shown above the content."}{" "}
          <span className="whitespace-nowrap">Ctrl / ⌘ + S to save.</span>
        </p>
      </header>
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
          {!draft && (
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className="content-button ml-3"
            >
              Try again
            </button>
          )}
        </div>
      )}
      {!draft && !error ? (
        <div
          role="status"
          className="h-96 animate-pulse rounded-xl bg-slate-100"
          aria-label="Loading guide editor"
        />
      ) : (
        draft && (
          <fieldset
            disabled={status === "saving"}
            className="min-w-0 space-y-6"
          >
            {source?.kind === "page" && (
              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="grid gap-5 sm:grid-cols-3">
                  <label className="sm:col-span-2">
                    <span className="content-label">Page title</span>
                    <input
                      className="content-input"
                      value={draft.title}
                      onChange={(e) => change({ title: e.target.value })}
                      required
                    />
                  </label>
                  <label>
                    <span className="content-label">Breadcrumb label</span>
                    <input
                      className="content-input"
                      value={draft.breadcrumb}
                      onChange={(e) => change({ breadcrumb: e.target.value })}
                      placeholder="Use the page title"
                    />
                  </label>
                </div>
                <div className="mt-5 flex flex-wrap items-end gap-6">
                  <label>
                    <span className="content-label">Sort order</span>
                    <input
                      type="number"
                      step="1"
                      className="content-input max-w-24"
                      value={draft.sortOrder}
                      onChange={(e) =>
                        change({ sortOrder: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 pb-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-amber-600"
                      checked={draft.published}
                      onChange={(e) => change({ published: e.target.checked })}
                    />
                    Published on the site
                  </label>
                </div>
              </section>
            )}
            <TiptapEditor
              content={draft.content}
              onChange={(content) => change({ content })}
              disabled={status === "saving"}
              onNormalize={normalize}
              savedRevision={savedRevision}
            />
          </fieldset>
        )
      )}
    </div>
  );
}
