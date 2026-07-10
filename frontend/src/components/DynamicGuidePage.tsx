'use client';

import React, { useEffect, useState } from 'react';
import { Compass, ChevronRight, AlertCircle, Loader2, BookOpen } from 'lucide-react';
import { contentApi, PageContent } from '@/services/api';

interface DynamicGuidePageProps {
  slug: string;
  breadcrumbLabel: string;
  fallbackContent?: React.ReactNode;
}

// Custom event fired after guide content is rendered into the DOM so
// ThemeLayout can re-index headings for the scroll-sync sidebar.
export const GUIDE_CONTENT_READY = 'guide:content-ready';

export default function DynamicGuidePage({ slug, breadcrumbLabel, fallbackContent }: DynamicGuidePageProps) {
  const [page, setPage] = useState<PageContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setPage(null);
    setLoading(true);
    setError(false);
    contentApi.getPage(slug)
      .then(setPage)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [slug]);

  // After content renders, fire the custom event so the sidebar re-indexes headings
  useEffect(() => {
    if (!page) return;
    // Small delay to ensure dangerouslySetInnerHTML has committed to DOM
    const t = setTimeout(() => {
      window.dispatchEvent(new CustomEvent(GUIDE_CONTENT_READY));
    }, 80);
    return () => clearTimeout(t);
  }, [page]);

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

  if (error || !page) {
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
  const cleanHtml = page.content.replace(/^<h1>.*?<\/h1>\s*<hr\s*\/?>\s*/i, '');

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
            <h1 className="text-3xl font-black text-slate-900 leading-none my-0 tracking-tight">{page.title}</h1>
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
