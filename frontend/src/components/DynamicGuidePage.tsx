'use client';

import React, { useEffect, useState } from 'react';
import { Compass, ChevronRight, AlertCircle, BookOpen } from 'lucide-react';
import { contentApi, api, PageContent, TaskRead } from '@/services/api';
import { taskLabel } from '@/lib/tasks';

interface DynamicGuidePageProps {
  slug: string;
  breadcrumbLabel: string;
  fallbackContent?: React.ReactNode;
  /** When set, content is fetched from /tasks/{taskName} instead of page_content */
  taskName?: string;
}

// Custom event fired after guide content is rendered into the DOM so
// ThemeLayout can re-index headings for the scroll-sync sidebar.
export const GUIDE_CONTENT_READY = 'guide:content-ready';

export default function DynamicGuidePage({ slug, breadcrumbLabel, fallbackContent, taskName }: DynamicGuidePageProps) {
  // Both results carry the key they were fetched for, so navigating to another
  // page makes the old one stale by comparison — no effect has to reset state
  // back to "loading" first (which is a cascading render, and a lint error).
  const [loaded, setLoaded] = useState<{ key: string; title: string; content: string | null } | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const key = taskName ?? slug;
  const page = loaded?.key === key ? loaded : null;
  const error = failedKey === key;
  const loading = !page && !error;
  const title = page?.title ?? '';
  const content = page?.content ?? null;

  useEffect(() => {
    const key = taskName ?? slug;
    // Task guides keep their prose on Task.content; standalone pages use page_content.
    const fetched = taskName
      ? api.getTaskByName(taskName).then((task: TaskRead) => ({ key, title: taskLabel(task.name), content: task.content ?? null }))
      : contentApi.getPage(slug).then((p: PageContent) => ({ key, title: p.title, content: p.content }));

    fetched.then(setLoaded).catch(() => setFailedKey(key));
  }, [slug, taskName]);

  // After content renders, fire the custom event so the sidebar re-indexes headings
  useEffect(() => {
    if (!content) return;
    const t = setTimeout(() => {
      window.dispatchEvent(new CustomEvent(GUIDE_CONTENT_READY));
    }, 80);
    return () => clearTimeout(t);
  }, [content]);

  const breadcrumb = (
    <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">
      <Compass className="h-3.5 w-3.5 text-amber-500" />
      <span>Guide</span>
      <ChevronRight className="h-3 w-3 text-slate-400" />
      <span className="text-slate-800">{breadcrumbLabel}</span>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        {breadcrumb}
        <article className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-10 shadow-lg shadow-slate-100/50 max-w-4xl mx-auto">
          {/* Skeleton Load State */}
          <div className="animate-pulse space-y-4">
            <div className="h-9 bg-slate-100 rounded-lg w-2/3" />
            <div className="h-px bg-slate-100 w-full" />
            <div className="space-y-2 pt-2">
              {[1, 2, 3, 4].map(i => <div key={i} className="h-4 bg-slate-100 rounded w-full" />)}
              <div className="h-4 bg-slate-100 rounded w-4/5" />
            </div>
            <div className="h-6 bg-slate-100 rounded w-1/2 mt-6" />
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-4 bg-slate-100 rounded w-full" />)}
            </div>
          </div>
        </article>
      </div>
    );
  }

  if (error || !content) {
    if (fallbackContent) return <>{fallbackContent}</>;
    return (
      <div className="space-y-6">
        {breadcrumb}
        <article className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-10 shadow-lg shadow-slate-100/50 max-w-4xl mx-auto">
          <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
            <AlertCircle className="h-4 w-4 text-amber-500 shrink-0" />
            <p className="text-sm text-amber-700">
              Content for this page could not be loaded. Please check that the backend server is running and this page exists in the database.
            </p>
          </div>
        </article>
      </div>
    );
  }

  // Strip leading <h1>...</h1> and <hr/> from HTML if they exist to prevent duplication
  const cleanHtml = content.replace(/^<h1>.*?<\/h1>\s*<hr\s*\/?>\s*/i, '');

  return (
    <div className="space-y-6">
      {breadcrumb}
      <article className="bg-white border border-slate-200/80 rounded-2xl p-6 md:p-10 shadow-lg shadow-slate-100/50 max-w-4xl mx-auto animate-fade-in">
        {/* Dynamic Page Header */}
        <div className="flex items-center gap-3 mb-6 mt-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-3xl font-black text-slate-900 leading-none my-0 tracking-tight">{title || breadcrumbLabel}</h1>
            <span className="text-xs font-bold text-amber-500 tracking-wider uppercase block mt-1">Core Guide Page</span>
          </div>
        </div>

        <hr className="border-slate-100 my-6" />

        <div
          className="guide-content prose prose-slate max-w-none text-slate-600"
          dangerouslySetInnerHTML={{ __html: cleanHtml }}
        />
      </article>
    </div>
  );
}
