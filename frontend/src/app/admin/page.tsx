'use client';

import React, { useEffect, useState } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Link from 'next/link';
import { FileText, Activity, Users, ArrowRight, BookOpen, Database, Zap, Boxes } from 'lucide-react';
import { adminApi, PageContent, TaskRead, AdminModel } from '@/services/api';
import { useStored } from '@/lib/stored';

export default function AdminDashboard() {
  const [pages, setPages] = useState<PageContent[]>([]);
  const [tasks, setTasks] = useState<TaskRead[]>([]);
  const [models, setModels] = useState<AdminModel[]>([]);
  const [loading, setLoading] = useState(true);
  const role = useStored('admin_role') ?? '';
  const username = useStored('admin_username') ?? '';

  useEffect(() => {
    Promise.all([adminApi.listPages(), adminApi.listTasks(), adminApi.listModels()])
      .then(([p, t, m]) => { setPages(p); setTasks(t); setModels(m); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const guidePages = pages.filter(p => !p.slug.startsWith('guide/datasets/'));
  const datasetPages = pages.filter(p => p.slug.startsWith('guide/datasets/'));

  const stats = [
    { label: 'Models', value: loading ? '—' : models.length, sub: `${models.reduce((n, m) => n + m.result_count, 0)} benchmark results`, icon: Boxes, href: '/admin/models' },
    { label: 'Guide Pages', value: loading ? '—' : guidePages.length, sub: 'Core guide articles', icon: BookOpen, href: '/admin/pages' },
    { label: 'Dataset Pages', value: loading ? '—' : datasetPages.length, sub: 'Dataset detail pages', icon: Database, href: '/admin/pages' },
    { label: 'Benchmark Tasks', value: loading ? '—' : tasks.length, sub: 'Task descriptions', icon: Activity, href: '/admin/tasks' },
  ];

  // Per-task guide pages are reached from the sidebar (built from listPages) and
  // task prose from /admin/tasks, so no task is named here.
  const quickLinks = [
    { label: 'Manage Models', href: '/admin/models', icon: Boxes },
    { label: 'Introduction Guide', href: '/admin/pages/guide%2Fintroduction', icon: BookOpen },
    { label: 'Task Descriptions', href: '/admin/tasks', icon: Activity },
    { label: 'Landing Page Settings', href: '/admin/landing', icon: FileText },
    ...(role === 'superadmin' ? [{ label: 'Manage Admin Users', href: '/admin/users', icon: Users }] : []),
  ];

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-5xl mx-auto">

        {/* Page header */}
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Welcome back, <span className="text-amber-600 font-semibold">{username}</span>. Manage your site content from here.
          </p>
        </div>

        {/* Stat cards — amber accent, light amber bg on icon */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Link
                key={stat.label}
                href={stat.href}
                className="group flex flex-col justify-between bg-white border border-slate-200 rounded-xl p-4 shadow-sm transition-all hover:shadow-md hover:border-amber-300 hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
                    <Icon className="h-4 w-4" />
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all" />
                </div>
                <p className="text-3xl font-extrabold text-slate-900">
                  {loading && stat.value === '—'
                    ? <span className="inline-block w-8 h-7 bg-slate-100 animate-pulse rounded" />
                    : stat.value}
                </p>
                <p className="text-xs font-bold text-slate-700 mt-0.5">{stat.label}</p>
                <p className="text-xs text-slate-400">{stat.sub}</p>
              </Link>
            );
          })}
        </div>

        {/* Quick actions + All pages */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">

          {/* Quick actions */}
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-500" />
              Quick Actions
            </h2>
            <div className="space-y-1">
              {quickLinks.map(link => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="group flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-amber-50 hover:border-amber-200 border border-transparent transition-all"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 shrink-0">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-sm text-slate-600 group-hover:text-slate-900 flex-1 transition-colors">{link.label}</span>
                    <ArrowRight className="h-3 w-3 text-slate-300 group-hover:text-amber-500 group-hover:translate-x-0.5 transition-all" />
                  </Link>
                );
              })}
            </div>
          </div>

          {/* All pages list */}
          <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FileText className="h-4 w-4 text-amber-500" />
                All Guide Pages
              </h2>
              <Link href="/admin/pages" className="text-xs font-semibold text-amber-600 hover:text-amber-500 flex items-center gap-1 transition-colors">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            {loading ? (
              <div className="space-y-2">
                {[1,2,3,4,5].map(i => <div key={i} className="h-8 bg-slate-100 rounded-lg animate-pulse" />)}
              </div>
            ) : (
              <div className="space-y-0.5 max-h-72 overflow-y-auto sidebar-scrollbar pr-1">
                {pages.slice(0, 16).map(page => (
                  <Link
                    key={page.slug}
                    href={`/admin/pages/${encodeURIComponent(page.slug)}`}
                    className="group flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-amber-50 transition-all"
                  >
                    <FileText className="h-3.5 w-3.5 text-slate-300 group-hover:text-amber-500 shrink-0 transition-colors" />
                    <span className="text-xs text-slate-500 group-hover:text-slate-800 transition-colors truncate flex-1">
                      {page.breadcrumb_label || page.title}
                    </span>
                    <ArrowRight className="h-3 w-3 text-slate-200 group-hover:text-amber-400 shrink-0 transition-all group-hover:translate-x-0.5" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Superadmin badge */}
        {role === 'superadmin' && (
          <div className="flex items-center gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 shrink-0">
              <Zap className="h-4 w-4 text-amber-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-amber-800">Superadmin access active</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage admin accounts from the{' '}
                <Link href="/admin/users" className="text-amber-600 font-semibold underline hover:text-amber-700">Users section</Link>.
              </p>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
