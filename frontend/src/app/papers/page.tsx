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
import { taskLabel, taskTheme, useTaskConfigs } from '@/lib/tasks';

interface Paper {
  title: string;
  url: string;
  code: string;
  venue: string;
  category: string;
  starred: boolean;
}

/** Chip and row colour for a research area. Hashed from the name like every task
 *  colour on the site, so any category — including one an admin introduces —
 *  gets a stable colour without a lookup table. */
function categoryColor(category: string): string {
  return category === 'All' ? '#1d4ed8' : taskTheme(category).hex;
}

export default function ResearchPapers() {
  const [papers, setPapers] = useState<Paper[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Only used to order the chips: benchmark tasks first, in task order.
  const { configs } = useTaskConfigs();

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

  /**
   * Chips are the categories actually stored on the papers — same approach as the
   * venue filter below. Benchmark-task categories come first in task order, the
   * rest alphabetically, so nothing is bucketed into a hardcoded "Others" and no
   * paper becomes unreachable when an admin adds a research area.
   */
  const categories = useMemo(() => {
    const present = new Set(papers.map(p => p.category).filter(Boolean));
    const taskFirst = configs.map(c => taskLabel(c.name)).filter(l => present.has(l));
    const rest = Array.from(present).filter(c => !taskFirst.includes(c)).sort();
    return ['All', ...taskFirst, ...rest];
  }, [papers, configs]);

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
      // Category filter
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;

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
        p.category.toLowerCase().includes(q)
      );
    });

    // Sort list: MSTN on top, then grouped in chip order, then alphabetically by title
    return [...list].sort((a, b) => {
      const aIsMstn = a.title.toLowerCase().includes('mstn');
      const bIsMstn = b.title.toLowerCase().includes('mstn');
      if (aIsMstn && !bIsMstn) return -1;
      if (!aIsMstn && bIsMstn) return 1;

      const idxA = categories.indexOf(a.category);
      const idxB = categories.indexOf(b.category);
      const orderA = idxA === -1 ? 99 : idxA;
      const orderB = idxB === -1 ? 99 : idxB;

      if (orderA !== orderB) {
        return orderA - orderB;
      }

      return a.title.localeCompare(b.title);
    });
  }, [papers, searchQuery, selectedCategory, selectedVenue, categories]);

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
                const color = categoryColor(cat);
                const isActive = selectedCategory === cat;
                const isHovered = hoveredCategory === cat;

                const buttonStyle: React.CSSProperties = {};
                if (isActive) {
                  buttonStyle.backgroundColor = color;
                  buttonStyle.borderColor = color;
                } else if (isHovered) {
                  buttonStyle.backgroundColor = `color-mix(in srgb, ${color} 8%, transparent)`;
                  buttonStyle.borderColor = `color-mix(in srgb, ${color} 30%, transparent)`;
                  buttonStyle.color = color;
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
                  const catColor = categoryColor(paper.category);
                  return (
                    <tr key={idx} className="hover:bg-slate-50/50 transition-colors" style={{ borderLeft: `4px solid ${catColor}` }}>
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
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded" style={{ backgroundColor: `color-mix(in srgb, ${catColor} 15%, transparent)`, color: catColor }}>
                            {paper.category}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4.5 whitespace-nowrap text-xs text-[var(--muted)]">
                        <span className="inline-flex items-center rounded-md px-2 py-1 text-[10px] font-bold border" style={{ backgroundColor: `color-mix(in srgb, ${catColor} 10%, transparent)`, color: catColor, borderColor: `color-mix(in srgb, ${catColor} 20%, transparent)` }}>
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
