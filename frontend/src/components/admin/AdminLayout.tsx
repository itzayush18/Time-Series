'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  FileText,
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
  Boxes,
  UploadCloud
} from 'lucide-react';
import { adminApi, PageContent } from '@/services/api';
import { clearStored, useStored } from '@/lib/stored';
import { taskLabel, taskSlug, taskTheme, useTaskConfigs } from '@/lib/tasks';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  // Identity and the access gate come straight from localStorage, no mount effect.
  const username = useStored('admin_username') ?? '';
  const role = useStored('admin_role') ?? '';
  const authorized = useStored('admin_token') !== null;

  // Dynamic pages list for layout hierarchy
  const [apiGuidePages, setApiGuidePages] = useState<PageContent[]>([]);
  const [apiDatasetPages, setApiDatasetPages] = useState<PageContent[]>([]);
  // Task order/labels/colours for the dataset guide groups.
  const { configs } = useTaskConfigs();

  // `null` = follow the route being edited; an explicit toggle wins after that.
  const [guideExpanded, setGuideExpanded] = useState<boolean | null>(null);
  const [datasetsExpanded, setDatasetsExpanded] = useState<boolean | null>(null);
  // Keyed by task slug; a group with no entry follows the route, else "first is open".
  const [expandedDatasetTasks, setExpandedDatasetTasks] = useState<Record<string, boolean>>({});

  // pathname format: /admin/pages/guide%2Fdatasets%2F<task-slug>%2F<dataset>
  const decodedPath = decodeURIComponent(pathname);
  const editingDatasetTask = decodedPath.includes('/admin/pages/guide/datasets/')
    ? decodedPath.split('/guide/datasets/')[1]?.split('/')[0]
    : undefined;
  const editingGuidePage = decodedPath.includes('/admin/pages/guide/') && !editingDatasetTask;
  const guideOpen = guideExpanded ?? editingGuidePage;
  const datasetsOpen = datasetsExpanded ?? !!editingDatasetTask;

  // Read inside the effect rather than from render state: during hydration the
  // store snapshot is still null, which would bounce a signed-in admin to /login.
  useEffect(() => {
    if (!localStorage.getItem('admin_token')) router.replace('/login?mode=admin');
  }, [router]);

  // Pages drive the dynamic navigation edit list.
  useEffect(() => {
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
  }, []);

  const handleLogout = () => {
    clearStored();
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
      papers: 'Research Papers',
      models: 'Models'
    };
    return map[seg] || seg.charAt(0).toUpperCase() + seg.slice(1);
  };

  /**
   * Dataset guide slugs are `guide/datasets/<task-slug>/<dataset>`, so the groups
   * come from the slugs themselves, ordered by /tasks/config. A slug matching no
   * task is still listed (last) rather than dropped — the old fixed TASK_ORDER
   * silently hid pages for any task an admin created.
   */
  const groupedDatasets = useMemo(() => {
    const groups = new Map<string, PageContent[]>();
    apiDatasetPages.forEach(p => {
      const parts = p.slug.split('/');
      if (parts.length < 4) return;
      groups.set(parts[2], [...(groups.get(parts[2]) ?? []), p]);
    });

    const order = configs.map(c => taskSlug(c.name));
    const slugs = [
      ...order.filter(s => groups.has(s)),
      ...[...groups.keys()].filter(s => !order.includes(s)),
    ];
    return slugs.map(slug => ({
      slug,
      label: taskLabel(slug),
      color: taskTheme(slug).hex,
      pages: [...groups.get(slug)!].sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99)),
    }));
  }, [apiDatasetPages, configs]);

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

        {/* Models */}
        <Link
          href="/admin/models"
          className={`group flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
            pathname.startsWith('/admin/models')
              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
              : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
          }`}
        >
          <Boxes className={`h-4 w-4 shrink-0 ${pathname.startsWith('/admin/models') ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
          <span className="flex-1">Models</span>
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
            onClick={() => setGuideExpanded(!guideOpen)}
            type="button"
            className="w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800/40 hover:text-white rounded-lg select-none cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <Compass className="h-4 w-4 shrink-0 text-slate-500" />
              <span>TS Guide Pages</span>
            </div>
            <ChevronRight className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${guideOpen ? 'rotate-90' : ''}`} />
          </button>
          {guideOpen && (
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
            onClick={() => setDatasetsExpanded(!datasetsOpen)}
            type="button"
            className="w-full flex items-center justify-between px-3 py-2 text-sm font-semibold text-slate-300 hover:bg-slate-800/40 hover:text-white rounded-lg select-none cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-3">
              <Database className="h-4 w-4 shrink-0 text-slate-500" />
              <span>Dataset Guides</span>
            </div>
            <ChevronRight className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${datasetsOpen ? 'rotate-90' : ''}`} />
          </button>
          {datasetsOpen && (
            <div className="ml-4 space-y-0.5 border-l border-slate-800 pl-2">
              {groupedDatasets.map((group, idx) => {
                const isTaskExpanded = expandedDatasetTasks[group.slug]
                  ?? (editingDatasetTask ? editingDatasetTask === group.slug : idx === 0);
                const toggleTask = () => {
                  setExpandedDatasetTasks(prev => ({ ...prev, [group.slug]: !isTaskExpanded }));
                };

                return (
                  <div key={group.slug} className="space-y-0.5 mt-1.5 first:mt-0">
                    <button
                      type="button"
                      onClick={toggleTask}
                      className="w-full flex items-center justify-between px-2 py-1 text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-wider select-none cursor-pointer text-left whitespace-nowrap"
                    >
                      <span className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: group.color }} />
                        {group.label}
                      </span>
                      <ChevronRight className={`h-3 w-3 text-slate-500 transition-transform duration-200 ${isTaskExpanded ? 'rotate-90' : ''}`} />
                    </button>
                    {isTaskExpanded && (
                      <div className="ml-3 space-y-0.5 border-l border-slate-800/50 pl-2">
                        {group.pages.map(page => {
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
