'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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
  User,
  LogIn
} from 'lucide-react';
import { GUIDE_CONTENT_READY } from '@/components/DynamicGuidePage';
import { taskLabel, taskSlug, useTaskConfigs } from '@/lib/tasks';
import { clearStored, setStored, useStored } from '@/lib/stored';

type NavLink = { name: string; href: string };
/** A collapsible group of links, labelled by task name. */
type NavGroup = { name: string; items: NavLink[] };

interface SidebarItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  subItems?: (NavLink | NavGroup)[];
}
interface SearchItem {
  title: string;
  category: 'Guide' | 'Dataset' | 'Leaderboard';
  href: string;
  snippet: string;
}

// Entries that are not derivable from a task: hand-written anchors into the
// introduction and the two worked dataset examples. Per-task guide and
// leaderboard entries are generated from /tasks/config in `searchIndex` below.
const STATIC_SEARCH_INDEX: SearchItem[] = [
  { title: 'Introduction to Time Series', category: 'Guide', href: '/guide/introduction', snippet: 'Components of Time Series, Trends, Seasonality, Cyclical patterns, and Noise.' },
  { title: 'Trends in Time Series', category: 'Guide', href: '/guide/introduction#1-trend', snippet: 'Long-term progression or direction of time series data.' },
  { title: 'Seasonality in Time Series', category: 'Guide', href: '/guide/introduction#2-seasonality', snippet: 'Repetitive, predictable fluctuations within a fixed period.' },
  { title: 'Cyclical Patterns', category: 'Guide', href: '/guide/introduction#3-cyclical-patterns', snippet: 'Fluctuations without fixed seasonal periods, often economic cycles.' },
  { title: 'Irregular/Noise Component', category: 'Guide', href: '/guide/introduction#4-irregular-noise', snippet: 'Random, unpredictable residuals in time series analysis.' },
  { title: 'Stationarity & Differencing', category: 'Guide', href: '/guide/introduction#stationarity', snippet: 'Mean, variance, and autocovariance remaining constant over time.' },
  { title: 'ETTh1 Dataset Guide', category: 'Dataset', href: '/guide/datasets/long-term-forecasting/etth1', snippet: 'Electricity Transformer Temperature dataset containing load and target variables.' },
  { title: 'ETTh1 Target Oil Temperature', category: 'Dataset', href: '/guide/datasets/long-term-forecasting/etth1#2-what-the-dataset-contains', snippet: 'Primary variable indicating electricity transformer health.' },
  { title: 'Weather Dataset Guide', category: 'Dataset', href: '/guide/datasets/long-term-forecasting/weather', snippet: 'Max Planck Institute dataset with 21 meteorological features recorded at 10-minute intervals.' },
  { title: 'Weather Dataset Tasks', category: 'Dataset', href: '/guide/datasets/long-term-forecasting/weather#4-commonly-used-tasks', snippet: 'Multivariate forecasting, imputation, and anomaly detection.' },
  { title: 'Overall Leaderboard', category: 'Leaderboard', href: '/leaderboard', snippet: 'Rankings of time series models across every benchmark task.' },
];

/**
 * Which datasets have a guide page, grouped by task name.
 *
 * ponytail: still a literal, because the guide URLs use slugs that do not all
 * round-trip to a dataset name (`electricity` -> `ECL`). Expose
 * `Dataset.supported_tasks` on `DatasetRead` and drive this from
 * `GET /datasets` once those slugs are reconciled.
 */
const DATASET_NAV: NavGroup[] = [
  { name: 'long_term_forecasting', items: [
    { name: 'ETTm1', href: '/guide/datasets/long-term-forecasting/ettm1' },
    { name: 'ETTm2', href: '/guide/datasets/long-term-forecasting/ettm2' },
    { name: 'ETTh1', href: '/guide/datasets/long-term-forecasting/etth1' },
    { name: 'ETTh2', href: '/guide/datasets/long-term-forecasting/etth2' },
    { name: 'Weather', href: '/guide/datasets/long-term-forecasting/weather' },
    { name: 'Electricity', href: '/guide/datasets/long-term-forecasting/electricity' },
    { name: 'Traffic', href: '/guide/datasets/long-term-forecasting/traffic' },
    { name: 'Exchange', href: '/guide/datasets/long-term-forecasting/exchange' },
    { name: 'ILI', href: '/guide/datasets/long-term-forecasting/ili' },
    { name: 'PEMS03', href: '/guide/datasets/long-term-forecasting/pemso3' },
    { name: 'PEMS04', href: '/guide/datasets/long-term-forecasting/pemso4' },
    { name: 'PEMS07', href: '/guide/datasets/long-term-forecasting/pemso7' },
    { name: 'PEMS08', href: '/guide/datasets/long-term-forecasting/pemso8' },
  ]},
  { name: 'short_term_forecasting', items: [
    { name: 'M4-Yearly', href: '/guide/datasets/short-term-forecasting/m4-yearly' },
    { name: 'M4-Quarterly', href: '/guide/datasets/short-term-forecasting/m4-quarterly' },
    { name: 'M4-Monthly', href: '/guide/datasets/short-term-forecasting/m4-monthly' },
    { name: 'M4-Weekly', href: '/guide/datasets/short-term-forecasting/m4-weekly' },
    { name: 'M4-Daily', href: '/guide/datasets/short-term-forecasting/m4-daily' },
    { name: 'M4-Hourly', href: '/guide/datasets/short-term-forecasting/m4-hourly' },
  ]},
  { name: 'imputation', items: [
    { name: 'ETTh1', href: '/guide/datasets/imputation/etth1' },
    { name: 'ETTh2', href: '/guide/datasets/imputation/etth2' },
    { name: 'ETTm1', href: '/guide/datasets/imputation/ettm1' },
    { name: 'ETTm2', href: '/guide/datasets/imputation/ettm2' },
    { name: 'Electricity', href: '/guide/datasets/imputation/electricity' },
    { name: 'Weather', href: '/guide/datasets/imputation/weather' },
  ]},
  { name: 'classification', items: [
    { name: 'EthanolConcentration', href: '/guide/datasets/classification/ethanol-concentration' },
    { name: 'FaceDetection', href: '/guide/datasets/classification/face-detection' },
    { name: 'Handwriting', href: '/guide/datasets/classification/handwriting' },
    { name: 'Heartbeat', href: '/guide/datasets/classification/heartbeat' },
    { name: 'JapaneseVowels', href: '/guide/datasets/classification/japanese-vowels' },
    { name: 'PEMS-SF', href: '/guide/datasets/classification/pems-sf' },
    { name: 'SelfRegulationSCP1', href: '/guide/datasets/classification/selfregulationscp1' },
    { name: 'SelfRegulationSCP2', href: '/guide/datasets/classification/selfregulationscp2' },
    { name: 'SpokenArabicDigits', href: '/guide/datasets/classification/spokenarabicdigits' },
    { name: 'UWaveGestureLibrary', href: '/guide/datasets/classification/uwavegesturelibrary' },
  ]},
  { name: 'anomaly_detection', items: [
    { name: 'SMD', href: '/guide/datasets/anomaly-detection/smd' },
    { name: 'MSL', href: '/guide/datasets/anomaly-detection/msl' },
    { name: 'SMAP', href: '/guide/datasets/anomaly-detection/smap' },
    { name: 'SWaT', href: '/guide/datasets/anomaly-detection/swat' },
    { name: 'PSM', href: '/guide/datasets/anomaly-detection/psm' },
  ]},
];

/** Reading order across every dataset group, for prev/next pagination and for
 *  /guide/datasets, which redirects to the first entry. */
export const FLAT_DATASETS: NavLink[] = DATASET_NAV.flatMap((group) => group.items);

export default function ThemeLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Admin, login and account routes bring their own chrome. This is a separate
  // component so SiteChrome's hooks stay unconditional — the check used to be an
  // early return sitting above every useState in the same function.
  if (pathname.startsWith('/admin') || pathname === '/login' || pathname === '/account') {
    return <>{children}</>;
  }
  return <SiteChrome pathname={pathname}>{children}</SiteChrome>;
}

function SiteChrome({ pathname, children }: { pathname: string; children: React.ReactNode }) {
  const router = useRouter();
  // Task tabs, guide links and search entries all come from task_metrics via
  // GET /tasks/config, so a task an admin adds appears in the nav on its own.
  const { configs } = useTaskConfigs();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // `null` on a section means "follow the route"; an explicit toggle wins after that.
  const [guideExpanded, setGuideExpanded] = useState<boolean | null>(null);
  const [tasksExpanded, setTasksExpanded] = useState<boolean | null>(null);
  const [datasetsExpanded, setDatasetsExpanded] = useState<boolean | null>(null);
  const [expandedDatasetTasks, setExpandedDatasetTasks] = useState<Record<string, boolean>>({});
  const [headings, setHeadings] = useState<{ path: string; items: { name: string; id: string; level: number }[] }>({ path: '', items: [] });
  const [activeHeadingId, setActiveHeadingId] = useState<string>('');

  // Sidebar width and signed-in identity live in localStorage, read without an effect.
  const isCollapsed = useStored('sidebar-collapsed') === 'true';
  const userRole = useStored('role');
  const storedName = useStored('username');
  const storedAdminName = useStored('admin_username');
  const userName = storedName || storedAdminName;

  const onGuideRoute = pathname.startsWith('/guide') && !pathname.startsWith('/guide/datasets');
  const onDatasetRoute = pathname.startsWith('/guide/datasets');
  const onTaskRoute = pathname.startsWith('/leaderboard/') && pathname !== '/leaderboard';
  // Dataset group owning the current route; off-route the first group stays open.
  const routeDatasetGroup = onDatasetRoute
    ? DATASET_NAV.find((g) => taskSlug(g.name) === pathname.split('/')[3])?.name
    : undefined;

  // Stale headings are dropped by the path comparison, so no effect has to clear
  // them. Memoised because the observer effect below depends on the array identity.
  const dynamicSubItems = useMemo(
    () => (headings.path === pathname ? headings.items : []),
    [headings, pathname],
  );


  // Search state variables
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchContainerRef = React.useRef<HTMLDivElement>(null);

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

  // Per-task guide and leaderboard entries are generated, so a task an admin
  // adds becomes searchable without an edit here.
  const searchIndex = useMemo<SearchItem[]>(() => [
    ...STATIC_SEARCH_INDEX,
    ...configs.flatMap((c) => {
      const label = taskLabel(c.name);
      return [
        {
          title: `${label} Guide`,
          category: 'Guide' as const,
          href: `/guide/${taskSlug(c.name)}`,
          snippet: c.description || `${label} concepts, datasets and metrics.`,
        },
        {
          title: `${label} Leaderboard`,
          category: 'Leaderboard' as const,
          href: `/leaderboard/${c.name}`,
          snippet: `Model rankings for ${label.toLowerCase()} benchmarks.`,
        },
      ];
    }),
  ], [configs]);

  // Search results are a filter of the index — derived, not synced state.
  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    return searchIndex.filter(item =>
      item.title.toLowerCase().includes(query) ||
      item.snippet.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query)
    ).slice(0, 6);
  }, [searchQuery, searchIndex]);

  // Index guide headings and populate sidebar — runs on pathname change AND when dynamic content loads
  const indexHeadings = useCallback(() => {
    if (!pathname.startsWith('/guide')) {
      setHeadings({ path: pathname, items: [] });
      return;
    }

    const headingEls = document.querySelectorAll('.guide-content h2, .guide-content h3');
    const items: { name: string; id: string; level: number }[] = [];

    headingEls.forEach((heading) => {
      const text = heading.textContent || '';
      const isH2 = heading.tagName.toLowerCase() === 'h2';

      let id = (heading as HTMLElement).id;
      if (!id) {
        id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || `heading-${Math.random()}`;
        (heading as HTMLElement).id = id;
      }

      items.push({ name: text, id, level: isH2 ? 2 : 3 });
    });

    setHeadings({ path: pathname, items });
    setActiveHeadingId('');
  }, [pathname]);

  // Re-index after a route change, once the new page has had a chance to render
  useEffect(() => {
    const timer = setTimeout(indexHeadings, 200);
    return () => clearTimeout(timer);
  }, [indexHeadings]);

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
    setStored('sidebar-collapsed', String(!isCollapsed));
  };

  const expandSidebar = () => {
    setStored('sidebar-collapsed', 'false');
  };

  const renderDynamicSubItems = () => {
    if (dynamicSubItems.length === 0) return null;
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

  // Guide nav — Introduction, then one entry per task. Task prose lives in
  // Task.content and the /guide/[task] route renders any of them.
  const guideSubItems: NavLink[] = useMemo(() => [
    { name: '1. Introduction', href: '/guide/introduction' },
    ...configs.map((c, i) => ({
      name: `${i + 2}. ${taskLabel(c.name)}`,
      href: `/guide/${taskSlug(c.name)}`,
    })),
  ], [configs]);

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
      subItems: configs.map((c) => ({
        name: taskLabel(c.name),
        href: `/leaderboard/${c.name}`,
      })),
    },
    {
      name: 'Datasets',
      href: '#datasets',
      icon: Database,
      subItems: DATASET_NAV,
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
              <h1 className="font-extrabold text-sm leading-none tracking-tight text-white">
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
              const isExpanded = item.href === '#guide'
                ? (guideExpanded ?? onGuideRoute)
                : item.href === '#tasks'
                  ? (tasksExpanded ?? onTaskRoute)
                  : (datasetsExpanded ?? onDatasetRoute);
              const toggleExpanded = () => {
                if (item.href === '#guide') setGuideExpanded(!isExpanded);
                if (item.href === '#tasks') setTasksExpanded(!isExpanded);
                if (item.href === '#datasets') setDatasetsExpanded(!isExpanded);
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
                      {item.subItems.map((sub) => {
                        if ('items' in sub) {
                          const isTaskExpanded = expandedDatasetTasks[sub.name]
                            ?? (routeDatasetGroup ? routeDatasetGroup === sub.name : sub.name === DATASET_NAV[0].name);
                          const toggleTask = () => {
                            setExpandedDatasetTasks(prev => ({
                              ...prev,
                              [sub.name]: !isTaskExpanded
                            }));
                          };
                          return (
                            <div key={sub.name} className="space-y-0.5 mt-1.5 first:mt-0">
                              <button
                                type="button"
                                onClick={toggleTask}
                                className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-wider select-none cursor-pointer transition-colors focus:outline-none focus:text-white text-left whitespace-nowrap"
                              >
                                <span>{taskLabel(sub.name)}</span>
                                <ChevronRight className={`h-3 w-3 text-slate-500 transition-transform duration-200 ${isTaskExpanded ? 'rotate-90' : ''}`} />
                              </button>
                              {isTaskExpanded && (
                                <div className="ml-3 space-y-0.5 border-l border-slate-800/50 pl-2">
                                  {sub.items.map((child) => {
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
                              href={sub.href}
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

  // Prev/next pagination reads the same nav lists the sidebar renders.
  const activeGuideIndex = guideSubItems.findIndex((sub) => sub.href === pathname);
  const activeDatasetIndex = FLAT_DATASETS.findIndex((sub) => sub.href === pathname);

  const isGuidePage = activeGuideIndex !== -1;
  const isDatasetPage = activeDatasetIndex !== -1;
  const showPagination = isGuidePage || isDatasetPage;

  const prevPage = isGuidePage && activeGuideIndex > 0
    ? guideSubItems[activeGuideIndex - 1]
    : isDatasetPage && activeDatasetIndex > 0
      ? FLAT_DATASETS[activeDatasetIndex - 1]
      : null;

  const nextPage = isGuidePage && activeGuideIndex < guideSubItems.length - 1
    ? guideSubItems[activeGuideIndex + 1]
    : isDatasetPage && activeDatasetIndex < FLAT_DATASETS.length - 1
      ? FLAT_DATASETS[activeDatasetIndex + 1]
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

          {/* Unified Login / Account / Logout Button */}
          {userRole ? (
            <div className="hidden sm:flex items-center gap-2 mr-3">
              <span className="text-xs text-slate-500 font-medium">
                Hi, <strong className="text-slate-800">{userName}</strong>
              </span>
              <Link
                href={userRole === 'admin' || userRole === 'superadmin' ? '/admin' : '/account'}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-amber-600 bg-amber-50 hover:bg-amber-100/70 border border-amber-200 transition-all"
              >
                <User className="h-3.5 w-3.5 text-amber-500" />
                {userRole === 'admin' || userRole === 'superadmin' ? 'Admin Panel' : 'My Account'}
              </Link>
              <button
                type="button"
                onClick={() => {
                  clearStored();
                  router.push('/login');
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-500 hover:text-red-600 hover:bg-red-50 transition-all"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden sm:flex items-center gap-1.5 mr-3 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 hover:text-amber-600 hover:bg-amber-50 border border-slate-200 hover:border-amber-200 transition-all shadow-sm"
            >
              <LogIn className="h-3.5 w-3.5 text-amber-500" />
              Sign In
            </Link>
          )}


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
                    href={prevPage.href}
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
                    href={nextPage.href}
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
