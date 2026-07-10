'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  TrendingUp,
  Menu,
  X,
  ChevronRight,
  ChevronLeft,
  Activity,
  Compass,
  FileText,
  Database,
  Search,
  Shield
} from 'lucide-react';
import { contentApi, PageContent } from '@/services/api';
import { GUIDE_CONTENT_READY } from '@/components/DynamicGuidePage';

interface SidebarSubItem {
  name: string;
  href?: string;
  items?: { name: string; href: string }[];
}

interface SidebarItem {
  name: string;
  href: string;
  icon: React.ComponentType<any>;
  subItems?: (SidebarSubItem | { name: string; href: string })[];
}
interface SearchItem {
  title: string;
  category: 'Guide' | 'Dataset' | 'Leaderboard';
  href: string;
  snippet: string;
}

const searchIndex: SearchItem[] = [
  // Introduction Guide
  { title: 'Introduction to Time Series', category: 'Guide', href: '/guide/introduction', snippet: 'Components of Time Series, Trends, Seasonality, Cyclical patterns, and Noise.' },
  { title: 'Trends in Time Series', category: 'Guide', href: '/guide/introduction#1-trend', snippet: 'Long-term progression or direction of time series data.' },
  { title: 'Seasonality in Time Series', category: 'Guide', href: '/guide/introduction#2-seasonality', snippet: 'Repetitive, predictable fluctuations within a fixed period.' },
  { title: 'Cyclical Patterns', category: 'Guide', href: '/guide/introduction#3-cyclical-patterns', snippet: 'Fluctuations without fixed seasonal periods, often economic cycles.' },
  { title: 'Irregular/Noise Component', category: 'Guide', href: '/guide/introduction#4-irregular-noise', snippet: 'Random, unpredictable residuals in time series analysis.' },
  { title: 'Stationarity & Differencing', category: 'Guide', href: '/guide/introduction#stationarity', snippet: 'Mean, variance, and autocovariance remaining constant over time.' },

  // Long-Term Forecasting Guide
  { title: 'Long-Term Forecasting Guide', category: 'Guide', href: '/guide/long-term-forecasting', snippet: 'Predicting values far into the future, scaling windows, and benchmark tasks.' },
  { title: 'What is Long-Term Forecasting?', category: 'Guide', href: '/guide/long-term-forecasting#1-introduction', snippet: 'Forecasting horizons exceeding 96 steps or more.' },
  { title: 'Common Architectures for Long-Term', category: 'Guide', href: '/guide/long-term-forecasting#common-architectures', snippet: 'PatchTST, DLinear, N-BEATS, and vanilla Transformers.' },

  // Short-Term Forecasting Guide
  { title: 'Short-Term Forecasting Guide', category: 'Guide', href: '/guide/short-term-forecasting', snippet: 'Immediate predictions, next-step modeling, and localized patterns.' },
  { title: 'Short-Term vs Long-Term Forecasting', category: 'Guide', href: '/guide/short-term-forecasting#1-introduction', snippet: 'Capturing autoregressive transitions and sudden peaks.' },

  // Imputation Guide
  { title: 'Imputation Guide', category: 'Guide', href: '/guide/imputation', snippet: 'Filling in missing values, sensor failures, and data reconstruction.' },

  // Classification Guide
  { title: 'Classification Guide', category: 'Guide', href: '/guide/classification', snippet: 'Categorizing time series sequences, heart rate patterns, and gesture recognition.' },

  // Anomaly Detection Guide
  { title: 'Anomaly Detection Guide', category: 'Guide', href: '/guide/anomaly-detection', snippet: 'Spotting outliers, structural shifts, and unusual spikes in data.' },

  // ETTh1 Dataset
  { title: 'ETTh1 Dataset Guide', category: 'Dataset', href: '/guide/datasets/long-term-forecasting/etth1', snippet: 'Electricity Transformer Temperature dataset containing load and target variables.' },
  { title: 'ETTh1 Target Oil Temperature', category: 'Dataset', href: '/guide/datasets/long-term-forecasting/etth1#2-what-the-dataset-contains', snippet: 'Primary variable indicating electricity transformer health.' },

  // Weather Dataset
  { title: 'Weather Dataset Guide', category: 'Dataset', href: '/guide/datasets/long-term-forecasting/weather', snippet: 'Max Planck Institute dataset with 21 meteorological features recorded at 10-minute intervals.' },
  { title: 'Weather Dataset Tasks', category: 'Dataset', href: '/guide/datasets/long-term-forecasting/weather#4-commonly-used-tasks', snippet: 'Multivariate forecasting, imputation, and anomaly detection.' },

  // Leaderboards
  { title: 'Overall Leaderboard', category: 'Leaderboard', href: '/leaderboard', snippet: 'Rankings of time series models across all forecasting, imputation, classification, and anomaly detection tasks.' },
  { title: 'Long-Term Forecasting Leaderboard', category: 'Leaderboard', href: '/leaderboard/long_term_forecasting', snippet: 'Model rankings for long-term horizon forecasting benchmarks.' },
  { title: 'Short-Term Forecasting Leaderboard', category: 'Leaderboard', href: '/leaderboard/short_term_forecasting', snippet: 'Model rankings for short-term horizon forecasting benchmarks.' },
  { title: 'Imputation Leaderboard', category: 'Leaderboard', href: '/leaderboard/imputation', snippet: 'Model rankings for time series missing value imputation.' },
  { title: 'Classification Leaderboard', category: 'Leaderboard', href: '/leaderboard/classification', snippet: 'Model rankings for time series classification.' },
  { title: 'Anomaly Detection Leaderboard', category: 'Leaderboard', href: '/leaderboard/anomaly_detection', snippet: 'Model rankings for time series anomaly detection.' }
];

export default function ThemeLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Bypass ThemeLayout entirely for admin routes — they have their own layout
  if (pathname.startsWith('/admin')) {
    return <>{children}</>;
  }

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [guideExpanded, setGuideExpanded] = useState(false);
  const [tasksExpanded, setTasksExpanded] = useState(false);
  const [datasetsExpanded, setDatasetsExpanded] = useState(false);
  const [expandedDatasetTasks, setExpandedDatasetTasks] = useState<Record<string, boolean>>({
    'Long-term forecasting': true,
    'Short-term forecasting': false,
    'Imputation': false,
    'Classification': false
  });
  const [dynamicSubItems, setDynamicSubItems] = useState<{ name: string; id: string; level: number }[]>([]);
  const [activeHeadingId, setActiveHeadingId] = useState<string>('');
  const [mounted, setMounted] = useState(false);

  // Dynamic sidebar data from API
  const [apiGuidePages, setApiGuidePages] = useState<PageContent[]>([]);
  const [apiDatasetPages, setApiDatasetPages] = useState<PageContent[]>([]);

  // Search state variables
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchItem[]>([]);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchContainerRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem('sidebar-collapsed');
    if (saved === 'true') {
      setIsCollapsed(true);
    }
    // Fetch all pages from the API to build the dynamic sidebar
    contentApi.listPages().then(pages => {
      const guidePages = pages
        .filter(p => p.slug.startsWith('guide/') && !p.slug.startsWith('guide/datasets/'))
        .sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
      const datasetPages = pages
        .filter(p => p.slug.startsWith('guide/datasets/'))
        .sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
      setApiGuidePages(guidePages);
      setApiDatasetPages(datasetPages);
    }).catch(() => { /* fallback to hardcoded if API fails */ });
  }, []);

  // Handle click outside search container
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search input Ctrl+K shortcut listener
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        const input = document.getElementById('global-search-input');
        if (input) input.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Update search results on query change
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const query = searchQuery.toLowerCase();
    const matches = searchIndex.filter(item =>
      item.title.toLowerCase().includes(query) ||
      item.snippet.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query)
    );
    setSearchResults(matches.slice(0, 6));
  }, [searchQuery]);

  // Auto-expand sections on route change
  useEffect(() => {
    if (pathname.startsWith('/guide') && !pathname.startsWith('/guide/datasets')) {
      setGuideExpanded(true);
    }
    if (pathname.startsWith('/guide/datasets')) {
      setDatasetsExpanded(true);
      if (pathname.includes('/long-term-forecasting')) {
        setExpandedDatasetTasks(prev => ({ ...prev, 'Long-term forecasting': true }));
      } else if (pathname.includes('/short-term-forecasting')) {
        setExpandedDatasetTasks(prev => ({ ...prev, 'Short-term forecasting': true }));
      } else if (pathname.includes('/imputation')) {
        setExpandedDatasetTasks(prev => ({ ...prev, 'Imputation': true }));
      } else if (pathname.includes('/classification')) {
        setExpandedDatasetTasks(prev => ({ ...prev, 'Classification': true }));
      }
    }
    if (pathname.startsWith('/leaderboard/') && pathname !== '/leaderboard') {
      setTasksExpanded(true);
    }
  }, [pathname]);

  // Index guide headings and populate sidebar — runs on pathname change AND when dynamic content loads
  const indexHeadings = useCallback(() => {
    if (!pathname.startsWith('/guide')) {
      setDynamicSubItems([]);
      return;
    }

    const headings = document.querySelectorAll('.guide-content h2, .guide-content h3');
    const items: { name: string; id: string; level: number }[] = [];

    headings.forEach((heading) => {
      const text = heading.textContent || '';
      const isH2 = heading.tagName.toLowerCase() === 'h2';

      let id = (heading as HTMLElement).id;
      if (!id) {
        id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `heading-${Math.random()}`;
        (heading as HTMLElement).id = id;
      }

      items.push({ name: text, id, level: isH2 ? 2 : 3 });
    });

    setDynamicSubItems(items);
    setActiveHeadingId('');
  }, [pathname]);

  // Re-index when pathname changes (clear stale items immediately)
  useEffect(() => {
    setDynamicSubItems([]);
    setActiveHeadingId('');
    const timer = setTimeout(indexHeadings, 200);
    return () => clearTimeout(timer);
  }, [pathname, indexHeadings]);

  // Re-index when dynamic content fires its ready event
  useEffect(() => {
    const handler = () => {
      setTimeout(indexHeadings, 80);
    };
    window.addEventListener(GUIDE_CONTENT_READY, handler);
    return () => window.removeEventListener(GUIDE_CONTENT_READY, handler);
  }, [indexHeadings]);

  // Observer to track active heading on scroll
  useEffect(() => {
    if (dynamicSubItems.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveHeadingId(entry.target.id);
          }
        });
      },
      {
        rootMargin: '-10% 0px -70% 0px',
        threshold: 0.1
      }
    );

    dynamicSubItems.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
    };
  }, [dynamicSubItems]);

  // Automatically scroll the sidebar dynamic container to keep the active heading in view
  useEffect(() => {
    if (!activeHeadingId) return;
    const activeLink = document.getElementById(`sidebar-link-${activeHeadingId}`);
    const container = document.getElementById('sidebar-dynamic-container');
    if (activeLink && container) {
      const containerHeight = container.clientHeight;
      const linkTop = activeLink.offsetTop;
      const linkHeight = activeLink.clientHeight;
      
      const scrollPosition = linkTop - (containerHeight / 2) + (linkHeight / 2);
      container.scrollTo({
        top: Math.max(0, scrollPosition),
        behavior: 'smooth'
      });
    }
  }, [activeHeadingId]);

  const toggleSidebar = () => {
    const nextVal = !isCollapsed;
    setIsCollapsed(nextVal);
    localStorage.setItem('sidebar-collapsed', String(nextVal));
  };

  const expandSidebar = () => {
    setIsCollapsed(false);
    localStorage.setItem('sidebar-collapsed', 'false');
  };

  const renderDynamicSubItems = () => {
    if (!mounted || dynamicSubItems.length === 0) return null;
    return (
      <div id="sidebar-dynamic-container" className="relative mt-1.5 ml-3 space-y-1 border-l border-slate-800/60 pl-2 pr-1 py-1 max-h-[250px] overflow-y-auto sidebar-scrollbar transition-all duration-300">
        {dynamicSubItems.map((topic, idx) => {
          const isTopicActive = activeHeadingId === topic.id;
          return (
            <a
              id={`sidebar-link-${topic.id}`}
              key={`${topic.id}-${idx}`}
              href={`#${topic.id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(topic.id)?.scrollIntoView({ behavior: 'smooth' });
                setActiveHeadingId(topic.id);
              }}
              className={`block text-[11px] py-1.5 px-2.5 rounded transition-all duration-150 whitespace-normal break-words leading-tight focus:outline-none focus:text-amber-400 focus-visible:ring-1 focus-visible:ring-amber-500/20 ${
                topic.level === 3 ? 'ml-3 font-normal' : 'font-semibold'
              } ${
                isTopicActive
                  ? 'text-amber-400 font-bold bg-amber-500/15'
                  : topic.level === 3
                    ? 'text-slate-300/80 hover:text-slate-200 hover:bg-slate-800/20'
                    : 'text-slate-200 hover:text-white hover:bg-slate-800/25'
              }`}
              title={topic.name.replace(/^(\d+(\.\d+)?\.?)\s*/, '')}
            >
              {topic.name}
            </a>
          );
        })}
      </div>
    );
  };

  // Build sidebar guide pages from API data (falls back to hardcoded if empty)
  const guideSubItems = apiGuidePages.length > 0
    ? apiGuidePages.map((p, i) => ({
        name: `${i + 1}. ${p.breadcrumb_label || p.title}`,
        href: `/${p.slug}`,
      }))
    : [
        { name: '1. Introduction', href: '/guide/introduction' },
        { name: '2. Long-Term Forecasting', href: '/guide/long-term-forecasting' },
        { name: '3. Short-Term Forecasting', href: '/guide/short-term-forecasting' },
        { name: '4. Imputation', href: '/guide/imputation' },
        { name: '5. Classification', href: '/guide/classification' },
        { name: '6. Anomaly Detection', href: '/guide/anomaly-detection' },
      ];

  // Build dataset sub-groups from API data
  const TASK_SLUGS: Record<string, string> = {
    'long-term-forecasting': 'Long-term Forecasting',
    'short-term-forecasting': 'Short-term Forecasting',
    'imputation': 'Imputation',
    'classification': 'Classification',
    'anomaly-detection': 'Anomaly Detection',
  };

  const datasetSubItems = (() => {
    if (apiDatasetPages.length === 0) {
      // Hardcoded fallback
      return [
        { name: 'Long-term forecasting', items: [
          { name: 'ETTm1', href: '/guide/datasets/long-term-forecasting/ettm1' },
          { name: 'ETTm2', href: '/guide/datasets/long-term-forecasting/ettm2' },
          { name: 'ETTh1', href: '/guide/datasets/long-term-forecasting/etth1' },
          { name: 'ETTh2', href: '/guide/datasets/long-term-forecasting/etth2' },
          { name: 'Weather', href: '/guide/datasets/long-term-forecasting/weather' },
          { name: 'Electricity', href: '/guide/datasets/long-term-forecasting/electricity' },
          { name: 'Traffic', href: '/guide/datasets/long-term-forecasting/traffic' },
          { name: 'Exchange', href: '/guide/datasets/long-term-forecasting/exchange' },
          { name: 'ILI', href: '/guide/datasets/long-term-forecasting/ili' },
        ]},
        { name: 'Short-term forecasting', items: [
          { name: 'M4-Yearly', href: '/guide/datasets/short-term-forecasting/m4-yearly' },
          { name: 'M4-Quarterly', href: '/guide/datasets/short-term-forecasting/m4-quarterly' },
          { name: 'M4-Monthly', href: '/guide/datasets/short-term-forecasting/m4-monthly' },
          { name: 'M4-Weekly', href: '/guide/datasets/short-term-forecasting/m4-weekly' },
          { name: 'M4-Daily', href: '/guide/datasets/short-term-forecasting/m4-daily' },
          { name: 'M4-Hourly', href: '/guide/datasets/short-term-forecasting/m4-hourly' },
        ]},
        { name: 'Imputation', items: [
          { name: 'ETTh1', href: '/guide/datasets/imputation/etth1' },
          { name: 'ETTh2', href: '/guide/datasets/imputation/etth2' },
          { name: 'Electricity', href: '/guide/datasets/imputation/electricity' },
          { name: 'Weather', href: '/guide/datasets/imputation/weather' },
        ]},
        { name: 'Classification', items: [
          { name: 'EthanolConcentration', href: '/guide/datasets/classification/ethanol-concentration' },
          { name: 'FaceDetection', href: '/guide/datasets/classification/face-detection' },
          { name: 'Handwriting', href: '/guide/datasets/classification/handwriting' },
          { name: 'Heartbeat', href: '/guide/datasets/classification/heartbeat' },
          { name: 'SelfRegulationSCP1', href: '/guide/datasets/classification/selfregulationscp1' },
          { name: 'SpokenArabicDigits', href: '/guide/datasets/classification/spokenarabicdigits' },
        ]},
        { name: 'Anomaly Detection', items: [
          { name: 'SMD', href: '/guide/datasets/anomaly-detection/smd' },
          { name: 'MSL', href: '/guide/datasets/anomaly-detection/msl' },
          { name: 'SMAP', href: '/guide/datasets/anomaly-detection/smap' },
          { name: 'SWaT', href: '/guide/datasets/anomaly-detection/swat' },
          { name: 'PSM', href: '/guide/datasets/anomaly-detection/psm' },
        ]},
      ];
    }
    // Group pages by taskSlug and sort by sort_order within each task stably
    const groups: Record<string, PageContent[]> = {};
    apiDatasetPages.forEach(p => {
      const parts = p.slug.split('/');
      if (parts.length < 4) return;
      const taskSlug = parts[2];
      if (!groups[taskSlug]) groups[taskSlug] = [];
      groups[taskSlug].push(p);
    });

    const TASK_ORDER = [
      'long-term-forecasting',
      'short-term-forecasting',
      'imputation',
      'classification',
      'anomaly-detection'
    ];

    const orderedGroups: { name: string; items: { name: string; href: string }[] }[] = [];
    TASK_ORDER.forEach(taskSlug => {
      const pages = groups[taskSlug];
      if (pages && pages.length > 0) {
        // Sort pages in this group by sort_order
        const sortedPages = [...pages].sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
        orderedGroups.push({
          name: TASK_SLUGS[taskSlug] || taskSlug,
          items: sortedPages.map(p => {
            const parts = p.slug.split('/');
            const datasetSlug = parts[3];
            return {
              name: p.breadcrumb_label || datasetSlug,
              href: `/${p.slug}`,
            };
          })
        });
      }
    });
    return orderedGroups;
  })();

  const menuItems: SidebarItem[] = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Overall Leaderboard', href: '/leaderboard', icon: TrendingUp },
    {
      name: 'Time Series Guide',
      href: '#guide',
      icon: Compass,
      subItems: guideSubItems,
    },
    {
      name: 'Benchmark Tasks',
      href: '#tasks',
      icon: Activity,
      subItems: [
        { name: 'Long-Term Forecasting', href: '/leaderboard/long_term_forecasting' },
        { name: 'Short-Term Forecasting', href: '/leaderboard/short_term_forecasting' },
        { name: 'Imputation', href: '/leaderboard/imputation' },
        { name: 'Classification', href: '/leaderboard/classification' },
        { name: 'Anomaly Detection', href: '/leaderboard/anomaly_detection' },
      ],
    },
    {
      name: 'Datasets',
      href: '#datasets',
      icon: Database,
      subItems: datasetSubItems,
    },
    { name: 'Research Papers', href: '/papers', icon: FileText },
  ];


  const isRouteActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '#tasks') {
      return pathname.startsWith('/leaderboard/') && pathname !== '/leaderboard';
    }
    if (href === '#guide') {
      return pathname.startsWith('/guide') && !pathname.startsWith('/guide/datasets');
    }
    if (href === '#datasets') {
      return pathname.startsWith('/guide/datasets');
    }
    return pathname === href || pathname.startsWith(href + '/');
  };

  const handleLinkClick = () => {
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-slate-800 bg-[#0c1730]">
      <div className="flex flex-col overflow-y-auto pt-5 pb-4 sidebar-scrollbar">
        <div className={`flex items-center mb-8 gap-2.5 transition-all duration-300 ${isCollapsed ? 'justify-center px-2' : 'px-6'}`}>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 text-white text-base font-extrabold shrink-0 shadow-md shadow-amber-950/20 border border-amber-500/25">
            T
          </div>
          {!isCollapsed && (
            <div className="transition-opacity duration-200">
              <h1 className="font-extrabold text-sm leading-none tracking-tight text-white" style={{ color: '#ffffff' }}>
                Time Series
              </h1>
              <span className="text-[10px] font-bold text-amber-400 tracking-wider uppercase block mt-0.5">
                Leaderboard
              </span>
            </div>
          )}
        </div>

        <nav className={`mt-2 flex-1 space-y-1 ${isCollapsed ? 'px-2' : 'px-4'}`}>
          {menuItems.map((item) => {
            const active = isRouteActive(item.href);
            const Icon = item.icon;

            if (item.subItems) {
              if (isCollapsed) {
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={expandSidebar}
                    className={`w-full group flex items-center justify-center rounded-lg py-2.5 text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/50 ${active
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-950/40'
                      : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
                      }`}
                    title={item.name}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                );
              }
              const isExpanded = item.href === '#guide' ? guideExpanded : item.href === '#tasks' ? tasksExpanded : datasetsExpanded;
              const toggleExpanded = () => {
                if (item.href === '#guide') setGuideExpanded(!guideExpanded);
                if (item.href === '#tasks') setTasksExpanded(!tasksExpanded);
                if (item.href === '#datasets') setDatasetsExpanded(!datasetsExpanded);
              };

              return (
                <div key={item.name} className="space-y-1 pt-1">
                  <button
                    onClick={toggleExpanded}
                    type="button"
                    className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-amber-400 hover:text-white uppercase tracking-wider select-none cursor-pointer transition-colors focus:outline-none focus:text-white focus-visible:ring-1 focus-visible:ring-amber-500/30 rounded"
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5 flex-shrink-0 text-amber-400" />
                      <span>{item.name}</span>
                    </div>
                    <ChevronRight className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} />
                  </button>
                  {isExpanded && (
                    <div className="ml-4 space-y-0.5 border-l border-slate-800/80 pl-1.5">
                      {item.subItems.map((sub: any) => {
                        if (sub.items) {
                          const isTaskExpanded = !!expandedDatasetTasks[sub.name];
                          const toggleTask = () => {
                            setExpandedDatasetTasks(prev => ({
                              ...prev,
                              [sub.name]: !prev[sub.name]
                            }));
                          };
                          return (
                            <div key={sub.name} className="space-y-0.5 mt-1.5 first:mt-0">
                              <button
                                type="button"
                                onClick={toggleTask}
                                className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-wider select-none cursor-pointer transition-colors focus:outline-none focus:text-white text-left whitespace-nowrap"
                              >
                                <span>{sub.name}</span>
                                <ChevronRight className={`h-3 w-3 text-slate-500 transition-transform duration-200 ${isTaskExpanded ? 'rotate-90' : ''}`} />
                              </button>
                              {isTaskExpanded && (
                                <div className="ml-3 space-y-0.5 border-l border-slate-800/50 pl-2">
                                  {sub.items.map((child: any) => {
                                    const childActive = pathname === child.href;
                                    return (
                                      <div key={child.name} className="space-y-0.5">
                                        <Link
                                          href={child.href}
                                          onClick={handleLinkClick}
                                          className={`group flex items-center rounded-md px-3 py-1.5 text-xs font-medium transition-all focus:outline-none focus:bg-slate-800/35 focus:text-white focus-visible:ring-1 focus-visible:ring-amber-500/20 ${childActive
                                            ? 'bg-blue-950/50 text-[#38bdf8] font-bold border-l-2 border-[#0ea5e9] pl-2'
                                            : 'text-slate-300 hover:bg-slate-800/25 hover:text-white hover:translate-x-0.5'
                                            }`}
                                        >
                                          <span>{child.name}</span>
                                        </Link>
                                        {childActive && renderDynamicSubItems()}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        }

                        const subActive = pathname === sub.href;
                        return (
                          <div key={sub.name} className="space-y-0.5">
                            <Link
                              href={sub.href || '#'}
                              onClick={handleLinkClick}
                              className={`group flex items-center rounded-md px-3 py-1.5 text-xs font-medium transition-all focus:outline-none focus:bg-slate-800/35 focus:text-white focus-visible:ring-1 focus-visible:ring-amber-500/20 ${subActive
                                ? 'bg-blue-950/50 text-[#38bdf8] font-bold border-l-2 border-[#0ea5e9] pl-2'
                                : 'text-slate-300 hover:bg-slate-800/25 hover:text-white hover:translate-x-0.5'
                                }`}
                            >
                              <span>{sub.name}</span>
                            </Link>
                            {subActive && renderDynamicSubItems()}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={handleLinkClick}
                className={`group flex items-center py-2.5 text-sm font-medium transition-all duration-200 focus:outline-none focus:bg-slate-800/40 focus:text-white focus-visible:ring-1 focus-visible:ring-amber-500/30 ${isCollapsed ? 'justify-center px-2 rounded-md' : 'px-3 gap-3 rounded-lg border-l-2'
                  } ${active
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold shadow-md shadow-blue-950/40 border-blue-500'
                    : 'text-slate-300 hover:bg-slate-800/40 hover:text-white hover:translate-x-1 border-transparent'
                  }`}
                title={isCollapsed ? item.name : undefined}
              >
                <Icon className="h-4 w-4 flex-shrink-0" />
                {!isCollapsed && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className={`border-t border-slate-800 bg-blue-950/20 p-4 transition-all duration-300 ${isCollapsed ? 'text-center px-1' : 'px-5'}`}>
        {isCollapsed ? (
          <span className="text-[10px] font-bold text-amber-400">IIT</span>
        ) : (
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest block">AI Research Lab</span>
            <span className="text-[10px] text-slate-400 block">IIT Indore, India</span>
          </div>
        )}
      </div>
    </div>
  );

  const guideItems = menuItems.find(item => item.href === '#guide')?.subItems || [];
  const datasetItems = menuItems.find(item => item.href === '#datasets')?.subItems || [];

  // Flatten datasets items for pagination calculation
  const flatDatasets = React.useMemo(() => {
    const list: { name: string; href: string }[] = [];
    datasetItems.forEach((sub: any) => {
      if (sub.items) {
        sub.items.forEach((child: any) => {
          list.push(child);
        });
      } else if (sub.href) {
        list.push(sub as any);
      }
    });
    return list;
  }, [datasetItems]);

  const activeGuideIndex = guideItems.findIndex((sub: any) => sub.href === pathname);
  const activeDatasetIndex = flatDatasets.findIndex((sub: any) => sub.href === pathname);

  const isGuidePage = activeGuideIndex !== -1;
  const isDatasetPage = activeDatasetIndex !== -1;
  const showPagination = isGuidePage || isDatasetPage;

  const prevPage = isGuidePage && activeGuideIndex > 0
    ? guideItems[activeGuideIndex - 1]
    : isDatasetPage && activeDatasetIndex > 0
      ? flatDatasets[activeDatasetIndex - 1]
      : null;

  const nextPage = isGuidePage && activeGuideIndex < guideItems.length - 1
    ? guideItems[activeGuideIndex + 1]
    : isDatasetPage && activeDatasetIndex < flatDatasets.length - 1
      ? flatDatasets[activeDatasetIndex + 1]
      : null;

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <div className={`hidden md:flex ${isCollapsed ? 'md:w-16' : 'md:w-60'} md:flex-col md:flex-shrink-0 transition-all duration-300`}>
        {sidebarContent}
      </div>

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 items-center justify-between border-b border-[var(--line)] bg-white/70 backdrop-blur-md px-4 md:px-6 relative z-30">
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              className="md:hidden rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--line)]/50 btn-interactive"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={toggleSidebar}
              className="hidden md:flex rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--line)]/50 transition-all border border-[var(--line)] btn-interactive"
              title={isCollapsed ? "Expand Sidebar" : "Minimize Sidebar"}
              aria-label="Toggle Sidebar"
            >
              {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          {/* Admin Login Button */}
          <Link
            href="/admin/login"
            className="hidden sm:flex items-center gap-1.5 mr-3 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-amber-600 hover:bg-amber-50 border border-slate-200 hover:border-amber-200 transition-all"
          >
            <Shield className="h-3.5 w-3.5" />
            Admin
          </Link>

          {/* Functional Search Bar */}
          <div className="flex-1 flex justify-end items-center" ref={searchContainerRef}>
            <div className="relative w-full max-w-[240px] sm:max-w-xs md:max-w-sm">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Search className="h-4 w-4 text-slate-400" />
              </div>
              <input
                id="global-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setIsSearchFocused(true)}
                placeholder="Search guide, datasets..."
                className="w-full rounded-full border border-slate-200 bg-slate-50 py-1.5 pl-10 pr-12 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:border-amber-500/80 focus:bg-white focus:outline-none focus:ring-4 focus:ring-amber-500/10 transition-all duration-300"
              />
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 font-mono text-[9px] font-bold text-slate-400 shadow-sm">
                  Ctrl K
                </kbd>
              </div>

              {/* Floating Dropdown Results */}
              {isSearchFocused && searchResults.length > 0 && (
                <div className="absolute right-0 top-full z-50 mt-2 w-full min-w-[280px] sm:min-w-[360px] rounded-xl border border-slate-200 bg-white p-2 shadow-2xl backdrop-blur-md animate-fade-in">
                  <div className="px-2 py-1 text-[10px] font-black text-slate-400 uppercase tracking-wider border-b border-slate-100 mb-1">
                    Search Results ({searchResults.length})
                  </div>
                  <div className="space-y-0.5 max-h-[250px] overflow-y-auto sidebar-scrollbar">
                    {searchResults.map((item, idx) => (
                      <Link
                        key={`${item.href}-${idx}`}
                        href={item.href}
                        onClick={() => {
                          setSearchQuery('');
                          setIsSearchFocused(false);
                        }}
                        className="group flex flex-col gap-0.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800 group-hover:text-amber-600 transition-colors leading-tight">
                            {item.title}
                          </span>
                          <span className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${item.category === 'Guide'
                              ? 'bg-amber-50 text-amber-600 border border-amber-100'
                              : item.category === 'Dataset'
                                ? 'bg-sky-50 text-sky-600 border border-sky-100'
                                : 'bg-indigo-50 text-indigo-600 border border-indigo-100'
                            }`}>
                            {item.category}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-medium line-clamp-1 leading-snug">
                          {item.snippet}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              {isSearchFocused && searchQuery.trim() !== '' && searchResults.length === 0 && (
                <div className="absolute right-0 top-full z-50 mt-2 w-full min-w-[280px] rounded-xl border border-slate-200 bg-white p-4 shadow-xl text-center">
                  <span className="text-xs font-medium text-slate-400">No results found for &ldquo;{searchQuery}&rdquo;</span>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8 bg-gradient-to-br from-[#fffdfa] via-[#fbfcff] 40% to-[#eef4ff] main-scrollbar">
          <div className="mx-auto max-w-5xl animate-fade-in">
            {children}

            {/* Guide/Dataset Pagination Navigation */}
            {showPagination && (
              <div className="mt-12 flex flex-col sm:flex-row justify-between items-stretch gap-4 border-t border-slate-200/80 pt-8 pb-16">
                {prevPage ? (
                  <Link
                    href={prevPage.href || '#'}
                    className="group flex flex-col items-start gap-1 rounded-xl border border-slate-200 bg-white p-4 hover:border-amber-500/60 hover:shadow-lg hover:shadow-amber-500/5 transition-all duration-300 w-full sm:w-72 active:scale-[0.99]"
                  >
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1 group-hover:text-amber-500 transition-colors">
                      &larr; Previous Section
                    </span>
                    <span className="text-sm font-extrabold text-slate-800 group-hover:text-slate-900 leading-tight">
                      {prevPage.name}
                    </span>
                  </Link>
                ) : (
                  <div className="hidden sm:block sm:w-72" />
                )}

                {nextPage ? (
                  <Link
                    href={nextPage.href || '#'}
                    className="group flex flex-col items-end text-right gap-1 rounded-xl border border-slate-200 bg-white p-4 hover:border-amber-500/60 hover:shadow-lg hover:shadow-amber-500/5 transition-all duration-300 w-full sm:w-72 active:scale-[0.99]"
                  >
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1 group-hover:text-amber-500 transition-colors">
                      Next Section &rarr;
                    </span>
                    <span className="text-sm font-extrabold text-slate-800 group-hover:text-slate-900 leading-tight">
                      {nextPage.name}
                    </span>
                  </Link>
                ) : (
                  <div className="hidden sm:block sm:w-72" />
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative flex w-64 max-w-xs flex-1 flex-col bg-[#0c1730] animate-fade-in">
            <div className="absolute top-0 right-0 -mr-12 pt-2">
              <button
                type="button"
                className="ml-1 flex h-10 w-10 items-center justify-center rounded-full bg-black/30 text-white"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}
    </div>
  );
}
