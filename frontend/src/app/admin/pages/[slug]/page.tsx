'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import AdminLayout from '@/components/admin/AdminLayout';
import TiptapEditor from '@/components/admin/TiptapEditor';
import Link from 'next/link';
import { ChevronLeft, Save, CheckCircle, AlertCircle, ExternalLink, Loader2 } from 'lucide-react';
import { adminApi, PageContent } from '@/services/api';

type SaveStatus = 'idle' | 'saving' | 'success' | 'error';

export default function EditPageAdmin() {
  const params = useParams();
  const router = useRouter();

  // Next.js encodes the slug param; decode it back to the real slug
  const rawSlug = Array.isArray(params.slug) ? params.slug.join('/') : (params.slug as string);
  const slug = decodeURIComponent(rawSlug);

  const [page, setPage] = useState<PageContent | null>(null);
  const [title, setTitle] = useState('');
  const [breadcrumb, setBreadcrumb] = useState('');
  const [content, setContent] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    adminApi.getPage(slug)
      .then(data => {
        setPage(data);
        setTitle(data.title);
        setBreadcrumb(data.breadcrumb_label || '');
        // Strip leading <h1>...</h1> and <hr/> when loading into editor
        const cleanContent = data.content.replace(/^<h1>.*?<\/h1>\s*<hr\s*\/?>\s*/i, '');
        setContent(cleanContent);
        setSortOrder((data as any).sort_order ?? 0);
        setIsPublished((data as any).is_published ?? true);
      })
      .catch(() => setErrorMsg(`Could not load page "${slug}". It may not exist in the database yet.`))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleSave = useCallback(async () => {
    if (!title.trim()) {
      setErrorMsg('Title cannot be empty.');
      return;
    }
    setSaveStatus('saving');
    setErrorMsg('');
    try {
      await adminApi.updatePage(slug, {
        title: title.trim(),
        content,
        breadcrumb_label: breadcrumb.trim() || undefined,
        sort_order: sortOrder,
        is_published: isPublished,
      });
      setSaveStatus('success');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } catch (err: any) {
      setSaveStatus('error');
      setErrorMsg('Failed to save. Please try again.');
    }
  }, [slug, title, content, breadcrumb, sortOrder, isPublished]);

  // Ctrl+S shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [handleSave]);

  const publicUrl = slug.startsWith('guide/') ? `/${slug}` : '#';

  return (
    <AdminLayout>
      <div className="space-y-5 max-w-4xl mx-auto">
        {/* Back + actions bar */}
        <div className="flex items-center justify-between">
          <Link href="/admin/pages" className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-700 transition-colors">
            <ChevronLeft className="h-4 w-4 animate-pulse-subtle" />
            All Pages
          </Link>

          <div className="flex items-center gap-2">
            {publicUrl !== '#' && (
              <a href={publicUrl} target="_blank" rel="noreferrer"
                className="flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-800 border border-slate-200 bg-white rounded-lg px-3 py-1.5 transition-all hover:border-slate-300">
                <ExternalLink className="h-3 w-3" />
                Preview
              </a>
            )}
            <button
              onClick={handleSave}
              disabled={saveStatus === 'saving' || loading}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-sm font-semibold transition-all ${
                saveStatus === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                  : saveStatus === 'error'
                  ? 'bg-red-50 border border-red-200 text-red-500'
                  : 'bg-amber-600 hover:bg-amber-500 text-white'
              } disabled:opacity-60 active:scale-[0.98] shadow-sm`}
            >
              {saveStatus === 'saving' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {saveStatus === 'success' && <CheckCircle className="h-3.5 w-3.5" />}
              {saveStatus === 'error' && <AlertCircle className="h-3.5 w-3.5" />}
              {saveStatus === 'idle' && <Save className="h-3.5 w-3.5" />}
              {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'success' ? 'Saved!' : saveStatus === 'error' ? 'Error' : 'Save (Ctrl+S)'}
            </button>
          </div>
        </div>

        {/* Page header */}
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">{loading ? 'Loading...' : title || 'Untitled Page'}</h1>
          <p className="text-xs font-mono text-slate-400 mt-0.5">{slug}</p>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2.5">
            <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
            <p className="text-xs text-red-600">{errorMsg}</p>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            <div className="h-10 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-96 bg-slate-100 rounded-xl animate-pulse" />
          </div>
        ) : (
          <div className="space-y-4">
            {/* Metadata fields */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Page Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Page title..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Breadcrumb Label</label>
                <input
                  type="text"
                  value={breadcrumb}
                  onChange={e => setBreadcrumb(e.target.value)}
                  placeholder="Short label..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-amber-500/60 focus:ring-1 focus:ring-amber-500/25 transition-all"
                />
              </div>
            </div>

            <div className="flex items-center gap-5">
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Sort Order</label>
                <input
                  type="number"
                  value={sortOrder}
                  onChange={e => setSortOrder(Number(e.target.value))}
                  className="w-20 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-sm text-slate-900 focus:outline-none focus:border-amber-500/60 transition-all text-center"
                />
              </div>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <div
                  onClick={() => setIsPublished(v => !v)}
                  className={`relative w-9 h-5 rounded-full transition-all ${isPublished ? 'bg-amber-500' : 'bg-slate-300'}`}
                >
                  <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${isPublished ? 'translate-x-4' : ''}`} />
                </div>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider select-none">
                  {isPublished ? 'Published' : 'Draft'}
                </span>
              </label>
            </div>

            {/* Tiptap Editor */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5 uppercase tracking-wider">Content</label>
              <TiptapEditor
                content={content}
                onChange={setContent}
                placeholder="Start writing your guide content..."
              />
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
