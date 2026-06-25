'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  TrendingUp,
  BookOpen,
  Sun,
  Moon,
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
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('sidebar-collapsed');
    if (saved === 'true') {
      setIsCollapsed(true);
    }
  }, []);

  const toggleSidebar = () => {
    const nextVal = !isCollapsed;
    setIsCollapsed(nextVal);
    localStorage.setItem('sidebar-collapsed', String(nextVal));
  };

  const expandSidebar = () => {
    setIsCollapsed(false);
    localStorage.setItem('sidebar-collapsed', 'false');
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as 'dark' | 'light' | null;
    const initialTheme = savedTheme || 'dark';
    setTheme(initialTheme);
    if (initialTheme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    if (newTheme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
  };

  const menuItems: SidebarItem[] = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Time Series Guide', href: '/guide', icon: Compass },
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
    { name: 'Metrics Glossary', href: '/metrics', icon: BookOpen },
    { name: 'Research Papers', href: '/papers', icon: FileText }
  ];

  const isRouteActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '#tasks') {
      return pathname.startsWith('/leaderboard/') && pathname !== '/leaderboard';
    }
    return pathname === href || pathname.startsWith(href + '/');
  };

  const handleLinkClick = () => {
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-[var(--line)] bg-[var(--surface)]">
      <div className="flex flex-col overflow-y-auto pt-5 pb-4">
        <div className={`flex items-center mb-8 gap-2.5 transition-all duration-300 ${isCollapsed ? 'justify-center px-2' : 'px-6'}`}>
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--accent)] text-white text-sm font-bold shrink-0">
            T
          </div>
          {!isCollapsed && (
            <div className="transition-opacity duration-200">
              <h1 className="font-bold text-sm leading-none text-[var(--text)]">
                Time Series
              </h1>
              <span className="text-[10px] text-[var(--muted)]">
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
                    className={`w-full group flex items-center justify-center rounded-md py-2 text-sm font-medium transition-colors ${
                      active ? 'bg-[var(--accent)]/10 text-[var(--accent)]' : 'text-[var(--muted)] hover:bg-[var(--line)]/50 hover:text-[var(--text)]'
                    }`}
                    title={item.name}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                );
              }
              return (
                <div key={item.name} className="space-y-1 pt-1">
                  <div className="flex items-center gap-2 px-3 py-1 text-xs font-medium text-[var(--muted)]">
                    <Icon className="h-3.5 w-3.5 flex-shrink-0" />
                    <span>{item.name}</span>
                  </div>
                  <div className="ml-5 space-y-0.5 border-l border-[var(--line)] pl-2">
                    {item.subItems.map((sub) => {
                      const subActive = pathname === sub.href;
                      return (
                        <Link
                          key={sub.name}
                          href={sub.href}
                          onClick={handleLinkClick}
                          className={`group flex items-center rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                            subActive
                              ? 'bg-[var(--accent)]/10 text-[var(--accent)]'
                              : 'text-[var(--muted)] hover:bg-[var(--line)]/50 hover:text-[var(--text)]'
                          }`}
                        >
                          <span>{sub.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            }

            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={handleLinkClick}
                className={`group flex items-center rounded-md py-2 text-sm font-medium transition-colors ${
                  isCollapsed ? 'justify-center px-2' : 'px-3 gap-3'
                } ${
                  active
                    ? 'bg-[var(--accent)]/10 text-[var(--accent)]'
                    : 'text-[var(--muted)] hover:bg-[var(--line)]/50 hover:text-[var(--text)]'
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

      <div className={`border-t border-[var(--line)] p-4 text-xs text-[var(--muted)] transition-all duration-300 ${isCollapsed ? 'text-center px-1' : 'px-4'}`}>
        {isCollapsed ? (
          <span className="text-xs">AI Lab</span>
        ) : (
          <span className="text-xs">Made in AI Lab, IIT Indore</span>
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
        <header className="flex h-14 items-center justify-between border-b border-[var(--line)] bg-[var(--surface)] px-4 md:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="md:hidden rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--line)]/50"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={toggleSidebar}
              className="hidden md:flex rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--line)]/50 transition-colors border border-[var(--line)]"
              title={isCollapsed ? "Expand Sidebar" : "Minimize Sidebar"}
              aria-label="Toggle Sidebar"
            >
              {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="rounded-md p-1.5 text-[var(--muted)] hover:bg-[var(--line)]/50 transition-colors border border-[var(--line)]"
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-8 bg-[var(--bg)]">
          <div className="mx-auto max-w-5xl animate-fade-in">{children}</div>
        </main>
      </div>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative flex w-64 max-w-xs flex-1 flex-col bg-[var(--surface)] animate-fade-in">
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
