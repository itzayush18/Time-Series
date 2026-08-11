'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  FileText,
  Settings,
  Users,
  Activity,
  LogOut,
  ChevronRight,
  Shield,
  Menu,
  X,
  Zap,
  ExternalLink,
  Compass,
  Database,
  BookOpen,
  UploadCloud
} from 'lucide-react';
import { adminApi, PageContent } from '@/services/api';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  superadminOnly?: boolean;
}

const TASK_COLORS_RAW: Record<string, string> = {
  'long-term-forecasting': '#2563eb',
  'short-term-forecasting': '#059669',
  'imputation': '#d97706',
  'classification': '#7c3aed',
  'anomaly-detection': '#e11d48',
  'long_term_forecasting': '#2563eb',
  'short_term_forecasting': '#059669',
  'anomaly_detection': '#e11d48',
};

const TASK_SLUGS: Record<string, string> = {
  'long-term-forecasting': 'Long-term Forecasting',
  'short-term-forecasting': 'Short-term Forecasting',
  'imputation': 'Imputation',
  'classification': 'Classification',
  'anomaly-detection': 'Anomaly Detection',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [role, setRole] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  // Dynamic pages list for layout hierarchy
  const [apiGuidePages, setApiGuidePages] = useState<PageContent[]>([]);
  const [apiDatasetPages, setApiDatasetPages] = useState<PageContent[]>([]);
  
  // Collapsible section states
  const [guideExpanded, setGuideExpanded] = useState(false);
  const [datasetsExpanded, setDatasetsExpanded] = useState(false);
  const [expandedDatasetTasks, setExpandedDatasetTasks] = useState<Record<string, boolean>>({
    'Long-term Forecasting': true,
    'Short-term Forecasting': false,
    'Imputation': false,
    'Classification': false,
    'Anomaly Detection': false,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('admin_token');
    if (!token) { router.replace('/login?mode=admin'); return; }
    setUsername(localStorage.getItem('admin_username') || '');
    setRole(localStorage.getItem('admin_role') || '');
    setAuthorized(true);

    // Load pages to build dynamic navigation edit list
    adminApi.listPages().then(pages => {
      const guidePages = pages
        .filter(p => p.slug.startsWith('guide/') && !p.slug.startsWith('guide/datasets/'))
        .sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
      const datasetPages = pages
        .filter(p => p.slug.startsWith('guide/datasets/'))
        .sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
      setApiGuidePages(guidePages);
      setApiDatasetPages(datasetPages);
    }).catch(console.error);
  }, [router]);

  // Auto-expand sections on route change if we are editing matching slugs
  useEffect(() => {
    // pathname format: /admin/pages/guide%2Fintroduction
    const decodedPath = decodeURIComponent(pathname);
    if (decodedPath.includes('/admin/pages/guide/')) {
      if (decodedPath.includes('/guide/datasets/')) {
        setDatasetsExpanded(true);
        const parts = decodedPath.split('/guide/datasets/');
        if (parts.length > 1) {
          const taskSegment = parts[1].split('/')[0];
          const taskName = TASK_SLUGS[taskSegment];
          if (taskName) {
            setExpandedDatasetTasks(prev => ({ ...prev, [taskName]: true }));
          }
        }
      } else {
        setGuideExpanded(true);
      }
    }
  }, [pathname]);

  const handleLogout = () => {
    localStorage.clear();
    router.replace('/login?mode=admin');
  };


  const getPageTitle = () => {
    const seg = pathname.split('/admin/')[1]?.split('/')[0] || '';
    if (!seg) return 'Dashboard';
    const map: Record<string, string> = {
      pages: 'Guide Pages',
      tasks: 'Task Descriptions',
      landing: 'Landing Page',
      users: 'Admin Users',
      papers: 'Research Papers'
    };
    return map[seg] || seg.charAt(0).toUpperCase() + seg.slice(1);
  };

  // Group dataset pages by task in stable sequence
  const groupedDatasets = (() => {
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

    const ordered: Record<string, PageContent[]> = {};
    TASK_ORDER.forEach(taskSlug => {
      const pages = groups[taskSlug];
      if (pages && pages.length > 0) {
        const groupName = TASK_SLUGS[taskSlug] || taskSlug;
        // Sort pages in this group by sort_order
        ordered[groupName] = [...pages].sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
      }
    });
    return ordered;
  })();

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-slate-800 bg-[#0c1730]">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-6 pt-5 pb-4 border-b border-slate-800 shrink-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 text-white text-base font-extrabold shrink-0 shadow-md shadow-amber-950/20 border border-amber-500/25">
          T
        </div>
        <div>
          <h1 className="font-extrabold text-sm leading-none tracking-tight text-white">Time Series</h1>
          <span className="text-[10px] font-bold text-amber-400 tracking-wider uppercase block mt-0.5">Admin Panel</span>
        </div>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto py-4 px-4 space-y-0.5 sidebar-scrollbar">
        <p className="px-3 mb-2 text-[10px] font-bold tracking-widest uppercase text-slate-500">Menu</p>
        
        {/* Dashboard */}
        <Link
          href="/admin"
          className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
            pathname === '/admin'
              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
          }`}
        >
          <LayoutDashboard className={`h-4 w-4 shrink-0 ${pathname === '/admin' ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
          <span className="flex-1">Dashboard</span>
        </Link>

        {/* Landing Page */}
        <Link
          href="/admin/landing"
          className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
            pathname.startsWith('/admin/landing')
              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
          }`}
        >
          <FileText className={`h-4 w-4 shrink-0 ${pathname.startsWith('/admin/landing') ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
          <span className="flex-1">Landing Page</span>
        </Link>

        {/* Dataset Requests */}
        <Link
          href="/admin/requests"
          className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
            pathname.startsWith('/admin/requests')
              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
          }`}
        >
          <UploadCloud className={`h-4 w-4 shrink-0 ${pathname.startsWith('/admin/requests') ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
          <span className="flex-1">Dataset Requests</span>
        </Link>

        {/* Model Requests */}
        <Link
          href="/admin/model-requests"
          className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
            pathname.startsWith('/admin/model-requests')
              ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
              : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
          }`}
        >
          <UploadCloud className={`h-4 w-4 shrink-0 ${pathname.startsWith('/admin/model-requests') ? 'text-indigo-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
          <span className="flex-1">Model Requests</span>
        </Link>

        {/* Collapsible: Time Series Guide */}
        <div className="space-y-0.5 pt-1">
          <button
            onClick={() => setGuideExpanded(!guideExpanded)}
            type="button"
            className="w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800/40 hover:text-white rounded-lg select-none cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <Compass className="h-4 w-4 shrink-0 text-slate-500" />
              <span>TS Guide Pages</span>
            </div>
            <ChevronRight className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${guideExpanded ? 'rotate-90' : ''}`} />
          </button>
          {guideExpanded && (
            <div className="ml-4 space-y-0.5 border-l border-slate-800 pl-2">
              {apiGuidePages.map((page, idx) => {
                const editHref = `/admin/pages/${encodeURIComponent(page.slug)}`;
                const isItemActive = decodeURIComponent(pathname) === `/admin/pages/${page.slug}`;
                return (
                  <Link
                    key={page.slug}
                    href={editHref}
                    className={`group flex items-center rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                      isItemActive
                        ? 'bg-amber-500/10 text-amber-400 font-bold border-l-2 border-amber-500 pl-2'
                        : 'text-slate-300 hover:bg-slate-800/25 hover:text-white'
                    }`}
                  >
                    <span>{idx + 1}. {page.breadcrumb_label || page.title}</span>
                  </Link>
                );
              })}
              {apiGuidePages.length === 0 && (
                <span className="text-[11px] text-slate-500 block px-3 py-1.5 italic">No pages loaded</span>
              )}
            </div>
          )}
        </div>

        {/* Task Descriptions Page Link */}
        <Link
          href="/admin/tasks"
          className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
            pathname.startsWith('/admin/tasks')
              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
          }`}
        >
          <Activity className={`h-4 w-4 shrink-0 ${pathname.startsWith('/admin/tasks') ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
          <span className="flex-1">Task Descriptions</span>
        </Link>

        {/* Collapsible: Datasets pages */}
        <div className="space-y-0.5 pt-1">
          <button
            onClick={() => setDatasetsExpanded(!datasetsExpanded)}
            type="button"
            className="w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800/40 hover:text-white rounded-lg select-none cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <Database className="h-4 w-4 shrink-0 text-slate-500" />
              <span>Dataset Guides</span>
            </div>
            <ChevronRight className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${datasetsExpanded ? 'rotate-90' : ''}`} />
          </button>
          {datasetsExpanded && (
            <div className="ml-4 space-y-0.5 border-l border-slate-800 pl-2">
              {Object.entries(groupedDatasets).map(([taskName, datasetPages]) => {
                const isTaskExpanded = !!expandedDatasetTasks[taskName];
                const toggleTask = () => {
                  setExpandedDatasetTasks(prev => ({ ...prev, [taskName]: !prev[taskName] }));
                };
                // Task specific color indicator
                const taskSlug = Object.keys(TASK_SLUGS).find(key => TASK_SLUGS[key] === taskName) || '';
                const taskColor = TASK_COLORS_RAW[taskSlug] || '#f59e0b';
                
                return (
                  <div key={taskName} className="space-y-0.5 mt-1.5 first:mt-0">
                    <button
                      type="button"
                      onClick={toggleTask}
                      className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-wider select-none cursor-pointer text-left whitespace-nowrap"
                    >
                      <span className="flex items-center gap-1">
                        {taskName}
                      </span>
                      <ChevronRight className={`h-3 w-3 text-slate-500 transition-transform duration-200 ${isTaskExpanded ? 'rotate-90' : ''}`} />
                    </button>
                    {isTaskExpanded && (
                      <div className="ml-3 space-y-0.5 border-l border-slate-800/50 pl-2">
                        {datasetPages.map(page => {
                          const editHref = `/admin/pages/${encodeURIComponent(page.slug)}`;
                          const isItemActive = decodeURIComponent(pathname) === `/admin/pages/${page.slug}`;
                          return (
                            <Link
                              key={page.slug}
                              href={editHref}
                              className={`group flex items-center rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                                isItemActive
                                  ? 'bg-amber-500/10 text-amber-400 font-bold border-l-2 border-amber-500 pl-2'
                                  : 'text-slate-300 hover:bg-slate-800/25 hover:text-white hover:translate-x-0.5'
                              }`}
                            >
                              <span>{page.breadcrumb_label || page.title.split(' ')[0]}</span>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Research Papers */}
        <Link
          href="/admin/papers"
          className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
            pathname.startsWith('/admin/papers')
              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
          }`}
        >
          <BookOpen className={`h-4 w-4 shrink-0 ${pathname.startsWith('/admin/papers') ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
          <span className="flex-1">Research Papers</span>
        </Link>



        {/* Admin Users */}
        {role === 'superadmin' && (
          <Link
            href="/admin/users"
            className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
              pathname.startsWith('/admin/users')
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
            }`}
          >
            <Users className={`h-4 w-4 shrink-0 ${pathname.startsWith('/admin/users') ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
            <span className="flex-1">Admin Users</span>
          </Link>
        )}

        <div className="my-4 h-px border-t border-slate-800" />
        <p className="px-3 mb-2 text-[10px] font-bold tracking-widest uppercase text-slate-500">Links</p>
        <Link
          href="/"
          target="_blank"
          className="group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-400 hover:bg-slate-800/40 hover:text-white transition-all"
        >
          <ExternalLink className="h-4 w-4 shrink-0 text-slate-500 group-hover:text-slate-300" />
          View Live Site
        </Link>
      </nav>

      {/* User card */}
      <div className="border-t border-slate-800 px-4 py-3 shrink-0">
        <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-slate-800/40 border border-slate-700/40">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/15 border border-amber-500/25 shrink-0">
            <Shield className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-white truncate">{username || '—'}</p>
            <p className="text-[10px] text-slate-400 capitalize flex items-center gap-1">
              {role === 'superadmin' && <Zap className="h-2.5 w-2.5 text-amber-400" />}
              {role || 'admin'}
            </p>
          </div>
          <button
            onClick={handleLogout}
            title="Logout"
            className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-all"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  if (!authorized) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0c1730]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
          <p className="text-sm font-medium text-slate-300">Checking credentials...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-60 md:shrink-0 flex-col">{sidebarContent}</aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-60 flex flex-col z-10">{sidebarContent}</aside>
          <div className="absolute top-3 left-[calc(15rem+1rem)]">
            <button onClick={() => setMobileOpen(false)} className="p-2 rounded-full bg-slate-800 text-slate-300 shadow border border-slate-700">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-white/90 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-3">
            <button className="md:hidden p-2 rounded-lg text-slate-400 hover:bg-slate-100 transition-all" onClick={() => setMobileOpen(true)}>
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Shield className="h-3 w-3 text-amber-500" />
              <span>Admin</span>
              {pathname !== '/admin' && (
                <>
                  <ChevronRight className="h-3 w-3" />
                  <span className="font-semibold text-slate-700">{getPageTitle()}</span>
                </>
              )}
            </div>
          </div>
          <span className="text-xs text-slate-400 hidden sm:block">
            Signed in as <span className="text-amber-600 font-semibold">{username}</span>
          </span>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-5 md:p-7 bg-slate-50 main-scrollbar">
          {children}
        </main>
      </div>
    </div>
  );
}
