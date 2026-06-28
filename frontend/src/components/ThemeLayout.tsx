'use client';

import React, { useState, useEffect } from 'react';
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
  FileText
} from 'lucide-react';

interface SidebarItem {
  name: string;
  href: string;
  icon: React.ComponentType<any>;
  subItems?: { name: string; href: string }[];
}

export default function ThemeLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [guideExpanded, setGuideExpanded] = useState(true);
  const [tasksExpanded, setTasksExpanded] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('sidebar-collapsed');
    if (saved === 'true') {
      setIsCollapsed(true);
    }
  }, []);

  // Auto-expand sections on route change
  useEffect(() => {
    if (pathname.startsWith('/guide')) {
      setGuideExpanded(true);
    }
    if (pathname.startsWith('/leaderboard/') && pathname !== '/leaderboard') {
      setTasksExpanded(true);
    }
  }, [pathname]);

  const toggleSidebar = () => {
    const nextVal = !isCollapsed;
    setIsCollapsed(nextVal);
    localStorage.setItem('sidebar-collapsed', String(nextVal));
  };

  const expandSidebar = () => {
    setIsCollapsed(false);
    localStorage.setItem('sidebar-collapsed', 'false');
  };

  const menuItems: SidebarItem[] = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    {
      name: 'Time Series Guide',
      href: '#guide',
      icon: Compass,
      subItems: [
        { name: 'Introduction', href: '/guide/introduction' },
        { name: 'Long-Term Forecasting', href: '/guide/long-term-forecasting' },
        { name: 'Short-Term Forecasting', href: '/guide/short-term-forecasting' },
        { name: 'Imputation', href: '/guide/imputation' },
        { name: 'Classification', href: '/guide/classification' },
        { name: 'Anomaly Detection', href: '/guide/anomaly-detection' }
      ]
    },
    { name: 'Overall Leaderboard', href: '/leaderboard', icon: TrendingUp },
    {
      name: 'Benchmark Tasks',
      href: '#tasks',
      icon: Activity,
      subItems: [
        { name: 'Long-Term Forecasting', href: '/leaderboard/long_term_forecasting' },
        { name: 'Short-Term Forecasting', href: '/leaderboard/short_term_forecasting' },
        { name: 'Imputation', href: '/leaderboard/imputation' },
        { name: 'Classification', href: '/leaderboard/classification' },
        { name: 'Anomaly Detection', href: '/leaderboard/anomaly_detection' }
      ]
    },
    { name: 'Research Papers', href: '/papers', icon: FileText }
  ];

  const isRouteActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '#tasks') {
      return pathname.startsWith('/leaderboard/') && pathname !== '/leaderboard';
    }
    if (href === '#guide') {
      return pathname.startsWith('/guide');
    }
    return pathname === href || pathname.startsWith(href + '/');
  };

  const handleLinkClick = () => {
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-slate-800 bg-[#0c1730]">
      <div className="flex flex-col overflow-y-auto pt-5 pb-4">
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
                    className={`w-full group flex items-center justify-center rounded-lg py-2.5 text-sm font-medium transition-all ${
                      active
                        ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-950/40'
                        : 'text-slate-300 hover:bg-slate-800/40 hover:text-white'
                    }`}
                    title={item.name}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                );
              }
              const isExpanded = item.href === '#guide' ? guideExpanded : tasksExpanded;
              const toggleExpanded = () => {
                if (item.href === '#guide') setGuideExpanded(!guideExpanded);
                if (item.href === '#tasks') setTasksExpanded(!tasksExpanded);
              };

              return (
                <div key={item.name} className="space-y-1 pt-1">
                  <button
                    onClick={toggleExpanded}
                    type="button"
                    className="w-full flex items-center justify-between px-3 py-1.5 text-xs font-bold text-amber-400 hover:text-white uppercase tracking-wider select-none cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5 flex-shrink-0 text-amber-400" />
                      <span>{item.name}</span>
                    </div>
                    <ChevronRight className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} />
                  </button>
                  {isExpanded && (
                    <div className="ml-5 space-y-0.5 border-l border-slate-800 pl-2">
                      {item.subItems.map((sub) => {
                        const subActive = pathname === sub.href;
                        return (
                          <Link
                            key={sub.name}
                            href={sub.href}
                            onClick={handleLinkClick}
                            className={`group flex items-center rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                              subActive
                                ? 'bg-blue-950/50 text-[#38bdf8] font-bold border-l-2 border-[#0ea5e9] pl-2'
                                : 'text-slate-400 hover:bg-slate-800/25 hover:text-white hover:translate-x-0.5'
                            }`}
                          >
                            <span>{sub.name}</span>
                          </Link>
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
                className={`group flex items-center py-2.5 text-sm font-medium transition-all duration-200 ${
                  isCollapsed ? 'justify-center px-2 rounded-md' : 'px-3 gap-3 rounded-lg border-l-2'
                } ${
                  active
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold shadow-md shadow-blue-950/40 border-blue-500'
                    : 'text-slate-300 hover:bg-slate-800/40 hover:text-white hover:translate-x-1 border-transparent'
                }`}
                title={isCollapsed ? item.name : undefined}
              >
                <Icon className={`h-4 w-4 flex-shrink-0`} />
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

  return (
    <div className="flex h-screen overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <div className={`hidden md:flex ${isCollapsed ? 'md:w-16' : 'md:w-60'} md:flex-col md:flex-shrink-0 transition-all duration-300`}>
        {sidebarContent}
      </div>

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-14 items-center justify-between border-b border-[var(--line)] bg-white/70 backdrop-blur-md px-4 md:px-6">
          <div className="flex items-center gap-2">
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

        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8 bg-gradient-to-br from-[#fffdfa] via-[#fbfcff] 40% to-[#eef4ff]">
          <div className="mx-auto max-w-5xl animate-fade-in">{children}</div>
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
