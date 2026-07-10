'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { 
  FileText, 
  GitBranch, 
  ExternalLink, 
  Search, 
  Layers, 
  CheckCircle2, 
  BookOpen,
  Loader2
} from 'lucide-react';
import { contentApi } from '@/services/api';

interface Paper {
  title: string;
  url: string;
  code: string;
  venue: string;
  category: string;
  starred: boolean;
}

function getNormalizedCategory(paper: Paper): string {
  const cat = paper.category;
  if (cat === 'Time Series Anomaly Detection' || cat === 'Anomaly Detection') {
    return 'Anomaly Detection';
  }
  if (cat === 'Time Series Early Classification' || cat === 'Classification') {
    return 'Classification';
  }
  if (cat === 'Irregular Time Series Learning' || cat === 'Imputation') {
    return 'Imputation';
  }
  if (cat === 'Time Series Foundation Model') {
    return 'Others';
  }
  if (cat === 'Time Series Forecasting' || cat === 'Long-Term Forecasting' || cat === 'Short-Term Forecasting') {
    const title = paper.title.toLowerCase();
    if (title.includes('short') || title.includes('st-') || title.includes('near-term') || title.includes('real-time')) {
      return 'Short-Term Forecasting';
    }
    return 'Long-Term Forecasting';
  }
  return 'Others';
}

const CATEGORY_COLOR_MAP: Record<string, string> = {
  'Long-Term Forecasting': '--color-task-ltf',
  'Short-Term Forecasting': '--color-task-stf',
  'Imputation': '--color-task-imp',
  'Classification': '--color-task-cls',
  'Anomaly Detection': '--color-task-ad',
  'Others': '--color-muted-foreground'
};

const CATEGORY_STYLE_MAP: Record<string, { activeBg: string, hoverBg: string, hoverBorder: string, hoverText: string }> = {
  'All': {
    activeBg: '#1d4ed8',
    hoverBg: '#eff6ff',
    hoverBorder: '#bfdbfe',
    hoverText: '#1e40af'
  },
  'Long-Term Forecasting': {
    activeBg: '#2563eb',
    hoverBg: '#eff6ff',
    hoverBorder: '#bfdbfe',
    hoverText: '#1d4ed8'
  },
  'Short-Term Forecasting': {
    activeBg: '#0ea5e9',
    hoverBg: '#f0f9ff',
    hoverBorder: '#bae6fd',
    hoverText: '#0369a1'
  },
  'Imputation': {
    activeBg: '#f59e0b',
    hoverBg: '#fffbeb',
    hoverBorder: '#fde68a',
    hoverText: '#b45309'
  },
  'Classification': {
    activeBg: '#7c3aed',
    hoverBg: '#f5f3ff',
    hoverBorder: '#ddd6fe',
    hoverText: '#6d28d9'
  },
  'Anomaly Detection': {
    activeBg: '#ef4444',
    hoverBg: '#fef2f2',
    hoverBorder: '#fecaca',
    hoverText: '#b91c1c'
  },
  'Others': {
    activeBg: '#64748b',
    hoverBg: '#f8fafc',
    hoverBorder: '#cbd5e1',
    hoverText: '#334155'
  }
};

export default function ResearchPapers() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedVenue, setSelectedVenue] = useState<string>('All');
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    contentApi.listPapers()
      .then((data) => {
        if (active) {
          const normalized = data.map((p) => ({
            title: p.title,
            url: p.url,
            code: p.code || '',
            venue: p.venue || 'N/A',
            category: p.category,
            starred: p.starred,
          }));
          setPapers(normalized);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          console.error(err);
          setError('Failed to fetch research papers from database.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Available Categories (5 main + Others)
  const categories = [
    'All',
    'Long-Term Forecasting',
    'Short-Term Forecasting',
    'Imputation',
    'Classification',
    'Anomaly Detection',
    'Others'
  ];

  // Major Venues for filtering (e.g. KDD, ICLR, NeurIPS, AAAI, IJCAI)
  const venues = useMemo(() => {
    const set = new Set<string>();
    papers.forEach(p => {
      const v = p.venue.split(' ')[0]; // Extract conference name prefix
      if (v) set.add(v);
    });
    return ['All', ...Array.from(set).sort()];
  }, [papers]);

  // Filter and sort papers based on search, filters, and custom ordering
  const filteredPapers = useMemo(() => {
    const list = papers.filter((p) => {
      const normalizedCat = getNormalizedCategory(p);
      
      // Category filter
      if (selectedCategory !== 'All' && normalizedCat !== selectedCategory) return false;
      
      // Venue filter
      if (selectedVenue !== 'All') {
        const vPrefix = p.venue.split(' ')[0];
        if (vPrefix !== selectedVenue) return false;
      }
      
      // Search query filter
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        p.title.toLowerCase().includes(q) ||
        p.venue.toLowerCase().includes(q) ||
        normalizedCat.toLowerCase().includes(q)
      );
    });

    const CATEGORY_ORDER = [
      'Long-Term Forecasting',
      'Short-Term Forecasting',
      'Imputation',
      'Classification',
      'Anomaly Detection',
      'Others'
    ];

    // Sort list: MSTN on top, then grouped by CATEGORY_ORDER sequence, then alphabetically by title
    return [...list].sort((a, b) => {
      const aIsMstn = a.title.toLowerCase().includes('mstn');
      const bIsMstn = b.title.toLowerCase().includes('mstn');
      if (aIsMstn && !bIsMstn) return -1;
      if (!aIsMstn && bIsMstn) return 1;

      const catA = getNormalizedCategory(a);
      const catB = getNormalizedCategory(b);
      const idxA = CATEGORY_ORDER.indexOf(catA);
      const idxB = CATEGORY_ORDER.indexOf(catB);
      
      const orderA = idxA === -1 ? 99 : idxA;
      const orderB = idxB === -1 ? 99 : idxB;

      if (orderA !== orderB) {
        return orderA - orderB;
      }

      return a.title.localeCompare(b.title);
    });
  }, [papers, searchQuery, selectedCategory, selectedVenue]);

  // Statistics
  const stats = useMemo(() => {
    const total = papers.length;
    const withCode = papers.filter(p => p.code).length;
    const filteredCount = filteredPapers.length;
    return { total, withCode, filteredCount };
  }, [papers, filteredPapers]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <Loader2 className="h-8 w-8 text-[#1d4ed8] animate-spin" />
        <p className="text-sm text-[var(--muted)]">Loading research database...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-24 text-red-500 font-semibold">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 leading-none flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-[#1d4ed8]" />
          <span>Research <span className="text-[#e28a2b] bg-gradient-to-r from-[#e28a2b] to-[#c27829] bg-clip-text text-transparent">Papers</span></span>
        </h1>
        <p className="text-[var(--muted)] mt-2 text-sm">
          A searchable index of time-series research papers from top AI venues.
        </p>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="relative w-full md:max-w-xs">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-3.5 w-3.5 text-[var(--muted)]" />
          </div>
          <input
            type="text"
            className="block w-full rounded-md border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-xs text-black placeholder-slate-400 focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] transition-all shadow-sm"
            placeholder="Search papers, venues, topics..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="premium-card flex items-center justify-between">
          <div>
            <span className="text-xs text-[var(--muted)] font-semibold uppercase tracking-wider">Papers</span>
            <p className="text-2xl font-extrabold tracking-tight mt-1">{stats.total}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
            <Layers className="h-5 w-5" />
          </div>
        </div>
        <div className="premium-card flex items-center justify-between">
          <div>
            <span className="text-xs text-[var(--muted)] font-semibold uppercase tracking-wider">Open Source</span>
            <p className="text-2xl font-extrabold tracking-tight mt-1">{stats.withCode}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
            <GitBranch className="h-5 w-5" />
          </div>
        </div>
        <div className="premium-card flex items-center justify-between">
          <div>
            <span className="text-xs text-[var(--muted)] font-semibold uppercase tracking-wider">Matches</span>
            <p className="text-2xl font-extrabold tracking-tight mt-1">{stats.filteredCount}</p>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
      </div>

      <div className="premium-card space-y-4">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="space-y-2 flex-1">
            <span className="text-xs text-slate-900 font-semibold uppercase tracking-wider">Research Area</span>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => {
                const styles = CATEGORY_STYLE_MAP[cat] || CATEGORY_STYLE_MAP['Others'];
                const isActive = selectedCategory === cat;
                const isHovered = hoveredCategory === cat;

                const buttonStyle: React.CSSProperties = {};
                if (isActive) {
                  buttonStyle.backgroundColor = styles.activeBg;
                  buttonStyle.borderColor = styles.activeBg;
                } else if (isHovered) {
                  buttonStyle.backgroundColor = styles.hoverBg;
                  buttonStyle.borderColor = styles.hoverBorder;
                  buttonStyle.color = styles.hoverText;
                }

                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    onMouseEnter={() => setHoveredCategory(cat)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    className={`px-3.5 py-1.5 text-[11px] font-bold rounded-full border transition-all duration-200 btn-interactive shadow-sm ${
                      isActive
                        ? 'text-white border-transparent'
                        : 'text-slate-700 bg-white border-slate-200'
                    }`}
                    style={buttonStyle}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 lg:w-48 shrink-0">
            <span className="text-xs text-slate-900 font-semibold uppercase tracking-wider">Venue</span>
            <select
              value={selectedVenue}
              onChange={(e) => setSelectedVenue(e.target.value)}
              className="block w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-black focus:border-[var(--accent)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] transition-all shadow-sm cursor-pointer"
            >
               <option value="All">All Venues</option>
               {venues.filter(v => v !== 'All').map((v) => (
                 <option key={v} value={v}>{v}</option>
               ))}
             </select>
          </div>
        </div>
      </div>

      {filteredPapers.length === 0 ? (
        <div className="text-center py-12 text-sm text-[var(--muted)] bg-[var(--surface)] border border-[var(--line)] rounded-lg">
          No papers match your search.
        </div>
      ) : (
        <div className="premium-card !p-0 overflow-hidden animate-fade-in">
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-[#f8fafc] border-b border-[var(--line)]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700">Paper Title</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-slate-700 w-36">Venue</th>
                  <th className="px-4 py-3 text-right text-xs font-semibold text-slate-700 w-48">Links</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]/60 bg-white">
                {filteredPapers.map((paper, idx) => {
                  const normalizedCat = getNormalizedCategory(paper);
                  const catColorVar = CATEGORY_COLOR_MAP[normalizedCat] || '--color-task-ltf';
                  return (
                    <tr key={idx} className="hover:bg-slate-50/50 transition-colors" style={{ borderLeft: `4px solid var(${catColorVar})` }}>
                      <td className="px-4 py-4.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-black leading-snug">
                            {paper.title}
                          </span>
                          {paper.starred && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 shadow-sm">
                              Key Paper
                            </span>
                          )}
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded" style={{ backgroundColor: `color-mix(in srgb, var(${catColorVar}) 15%, transparent)`, color: `var(${catColorVar})` }}>
                            {normalizedCat}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4.5 whitespace-nowrap text-xs text-[var(--muted)]">
                        <span className="inline-flex items-center rounded-md px-2 py-1 text-[10px] font-bold border" style={{ backgroundColor: `color-mix(in srgb, var(${catColorVar}) 10%, transparent)`, color: `var(${catColorVar})`, borderColor: `color-mix(in srgb, var(${catColorVar}) 20%, transparent)` }}>
                          {paper.venue}
                        </span>
                      </td>
                      <td className="px-4 py-4.5 whitespace-nowrap text-right text-xs space-x-1.5">
                        {paper.url ? (
                          <a
                              href={paper.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-[var(--accent)] hover:text-white hover:border-[var(--accent)] text-xs font-bold text-slate-800 transition-all btn-interactive shadow-sm hover:shadow"
                          >
                            <FileText className="h-3 w-3" />
                            <span>Paper</span>
                            <ExternalLink className="h-2.5 w-2.5 opacity-50" />
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-50 text-slate-300 border border-slate-100 text-xs font-bold select-none">
                            <FileText className="h-3 w-3" />
                            <span>No PDF</span>
                          </span>
                        )}
                        {paper.code ? (
                          <a
                              href={paper.code}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-xs font-bold text-slate-800 transition-all btn-interactive shadow-sm hover:shadow"
                          >
                            <GitBranch className="h-3 w-3" />
                            <span>Code</span>
                            <ExternalLink className="h-2.5 w-2.5 opacity-50" />
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-slate-50 text-slate-300 border border-slate-100 text-xs font-bold select-none">
                            <GitBranch className="h-3 w-3" />
                            <span>No Code</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
