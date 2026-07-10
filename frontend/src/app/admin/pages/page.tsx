'use client';

import React, { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Link from 'next/link';
import { Search, FileText, ChevronRight, Eye, EyeOff } from 'lucide-react';
import { adminApi, PageContent } from '@/services/api';

const CATEGORY_MAP: Record<string, string> = {
  'guide/introduction': 'Core Guide',
  'guide/long-term-forecasting': 'Core Guide',
  'guide/short-term-forecasting': 'Core Guide',
  'guide/imputation': 'Core Guide',
  'guide/classification': 'Core Guide',
  'guide/anomaly-detection': 'Core Guide',
};

function getCategoryColor(slug: string): string {
  if (slug.startsWith('guide/datasets/long-term-forecasting')) return 'text-blue-700 bg-blue-100/70 border border-blue-200/50';
  if (slug.startsWith('guide/datasets/short-term-forecasting')) return 'text-emerald-700 bg-emerald-100/70 border border-emerald-200/50';
  if (slug.startsWith('guide/datasets/imputation')) return 'text-amber-700 bg-amber-100/70 border border-amber-200/50';
  if (slug.startsWith('guide/datasets/classification')) return 'text-violet-700 bg-violet-100/70 border border-violet-200/50';
  if (slug.startsWith('guide/datasets/anomaly-detection')) return 'text-rose-700 bg-rose-100/70 border border-rose-200/50';
  if (CATEGORY_MAP[slug]) return 'text-amber-600 bg-[#0c1730]/5 border border-amber-500/20';
  return 'text-slate-500 bg-slate-100';
}

function getCategoryLabel(slug: string): string {
  if (slug.startsWith('guide/datasets/long-term-forecasting')) return 'Dataset · LTF';
  if (slug.startsWith('guide/datasets/short-term-forecasting')) return 'Dataset · STF';
  if (slug.startsWith('guide/datasets/imputation')) return 'Dataset · Imputation';
  if (slug.startsWith('guide/datasets/classification')) return 'Dataset · Classification';
  if (slug.startsWith('guide/datasets/anomaly-detection')) return 'Dataset · Anomaly Det.';
  if (CATEGORY_MAP[slug]) return 'Core Guide';
  return 'Page';
}

export default function AdminPagesPage() {
  const [pages, setPages] = useState<PageContent[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi.listPages()
      .then(data => setPages(data))
      .catch(() => setError('Failed to load pages. Please check your connection.'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = pages.filter(p =>
    !searchQuery ||
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.slug.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Group pages by category
  const grouped = filtered.reduce<Record<string, PageContent[]>>((acc, page) => {
    const cat = getCategoryLabel(page.slug);
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(page);
    return acc;
  }, {});

  return (
    <AdminLayout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Guide Pages</h1>
            <p className="text-sm text-slate-500 mt-1">
              {loading ? 'Loading...' : `${pages.length} pages — click any page to edit with the rich text editor.`}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search pages..."
              className="w-full bg-white border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/30 transition-all"
            />
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="h-20 bg-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(grouped).map(([category, categoryPages]) => (
              <div key={category}>
                <h2 className="text-xs font-bold text-amber-600 uppercase tracking-widest mb-2 px-1 flex items-center gap-2">
                  <span className="h-px flex-1 bg-amber-100" />
                  {category}
                  <span className="h-px flex-1 bg-amber-100" />
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {categoryPages.map(page => (
                    <Link
                      key={page.slug}
                      href={`/admin/pages/${encodeURIComponent(page.slug)}`}
                      className="group flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-4 hover:border-amber-300 hover:shadow-lg hover:shadow-amber-500/5 transition-all shadow-sm"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 shrink-0 group-hover:bg-amber-500 transition-colors">
                          <FileText className="h-3.5 w-3.5 text-amber-600 group-hover:text-white transition-colors" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-800 leading-tight truncate group-hover:text-slate-900 transition-colors">
                            {page.title}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5 truncate font-mono">{page.slug}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${getCategoryColor(page.slug)}`}>
                          {getCategoryLabel(page.slug)}
                        </span>
                        <div className="flex items-center gap-1 text-xs text-slate-400 group-hover:text-amber-500 transition-colors">
                          <span>Edit</span>
                          <ChevronRight className="h-3 w-3" />
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="text-center py-16 text-slate-400">
                <FileText className="h-8 w-8 mx-auto mb-3 opacity-30" />
                <p className="text-sm">No pages match your search query.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
