'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  TrendingUp,
  BarChart3,
  Database,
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

  // Initialize sidebar collapsed state from localStorage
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

  // Initialize theme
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
    { name: 'Time Series Guide', href: '/guide', icon: Compass },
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
    <div className="flex h-full flex-col justify-between border-r border-border bg-card text-card-foreground">
      <div className="flex flex-col overflow-y-auto pt-5 pb-4">
        {/* Logo */}
        <div className={`flex items-center mb-8 gap-2.5 transition-all duration-300 ${isCollapsed ? 'justify-center px-2' : 'px-6'}`}>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-tr from-blue-600 to-violet-600 text-white font-black shadow-md shadow-blue-500/10 shrink-0">
            ⚡
          </div>
          {!isCollapsed && (
            <div className="transition-opacity duration-200">
              <h1 className="font-black text-lg leading-none tracking-tight text-foreground">
                Leaderboard
              </h1>
              <span className="text-[9px] text-muted-foreground tracking-widest uppercase font-black">
                Time Series Evaluation
              </span>
            </div>
          )}
        </div>

        {/* Navigation Items */}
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
                    className={`w-full group flex items-center justify-center rounded-lg py-2.5 text-sm font-semibold transition-all duration-200 cursor-pointer ${
                      active ? 'bg-primary/10 text-primary border-l-2 border-primary font-bold shadow-sm shadow-primary/5' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                    title={item.name}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </button>
                );
              }
              return (
                <div key={item.name} className="space-y-1.5 pt-1">
                  <div className="flex items-center gap-3 px-3 py-1.5 text-xs font-black uppercase tracking-wider text-muted-foreground/80">
                    <Icon className="h-4 w-4 flex-shrink-0" />
                    <span>{item.name}</span>
                  </div>
                  <div className="pl-3 space-y-1 border-l border-border/40 ml-5">
                    {item.subItems.map((sub) => {
                      const subActive = pathname === sub.href;
                      return (
                        <Link
                          key={sub.name}
                          href={sub.href}
                          onClick={handleLinkClick}
                          className={`group flex items-center justify-between rounded-md px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${
                            subActive
                              ? 'bg-primary/10 text-primary border-l-2 border-primary pl-2.5 font-bold shadow-sm shadow-primary/5'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                          }`}
                        >
                          <span>{sub.name}</span>
                          <ChevronRight className={`h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity duration-200 ${subActive ? 'opacity-100 text-primary' : ''}`} />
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
                className={`group flex items-center rounded-lg py-2.5 text-sm font-semibold transition-all duration-200 ${
                  isCollapsed ? 'justify-center px-2' : 'px-3 gap-3'
                } ${
                  active
                    ? 'bg-primary/10 text-primary border-l-2 border-primary pl-2.5 font-bold shadow-sm shadow-primary/5'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
                title={isCollapsed ? item.name : undefined}
              >
                <Icon className={`h-4.5 w-4.5 flex-shrink-0 ${active ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'}`} />
                {!isCollapsed && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Info */}
      <div className={`border-t border-border p-4 text-xs text-muted-foreground transition-all duration-300 ${isCollapsed ? 'text-center px-1' : 'px-4'}`}>
        {isCollapsed ? (
          <span className="font-bold text-foreground">v1.0</span>
        ) : (
          <>
            <p className="font-semibold text-foreground">Leaderboard Platform</p>
            <p className="mt-0.5">Time Series Evaluation v1.0</p>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Sidebar for Desktop */}
      <div className={`hidden md:flex ${isCollapsed ? 'md:w-16' : 'md:w-64'} md:flex-col md:flex-shrink-0 transition-all duration-300`}>
        {sidebarContent}
      </div>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header className="flex h-16 items-center justify-between border-b border-border bg-card px-4 md:px-8 text-card-foreground">
          {/* Mobile hamburger menu / Desktop Collapse toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="md:hidden rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus:outline-none"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-6 w-6" />
            </button>

            {/* Sidebar toggle button for Desktop */}
            <button
              type="button"
              onClick={toggleSidebar}
              className="hidden md:flex rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus:outline-none transition-colors border border-border"
              title={isCollapsed ? "Expand Sidebar" : "Minimize Sidebar"}
              aria-label="Toggle Sidebar"
            >
              {isCollapsed ? <ChevronRight className="h-4.5 w-4.5" /> : <ChevronLeft className="h-4.5 w-4.5" />}
            </button>
          </div>

          {/* Title or Breadcrumb (Client-side Page Details) */}
          <div className="flex items-center gap-4">
            <span className="hidden md:inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-500 ring-1 ring-inset ring-emerald-500/20">
              Live API Connected
            </span>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-4">
            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="rounded-lg p-2 text-muted-foreground hover:bg-muted hover:text-foreground focus:outline-none transition-colors border border-border"
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
          </div>
        </header>

        {/* Page Content View */}
        <main className="flex-1 overflow-y-auto px-4 py-8 md:px-8 bg-background">
          <div className="mx-auto max-w-7xl animate-fade-in">{children}</div>
        </main>
      </div>

      {/* Mobile Drawer Sidebar overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          {/* Backdrop mask */}
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          {/* Sidebar Drawer container */}
          <div className="relative flex w-64 max-w-xs flex-1 flex-col bg-card animate-fade-in">
            <div className="absolute top-0 right-0 -mr-12 pt-2">
              <button
                type="button"
                className="ml-1 flex h-10 w-10 items-center justify-center rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white bg-slate-900/30 text-white"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}
    </div>
  );
}
