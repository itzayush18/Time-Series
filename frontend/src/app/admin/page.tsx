"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Boxes,
  Database,
  FileText,
  Shield,
  UploadCloud,
  Users,
} from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import { adminApi, type AdminModel, type TaskRead } from "@/services/api";
import { cmsPages, type CmsPage } from "@/lib/cms-pages";
import { useStored } from "@/lib/stored";

export default function AdminDashboard() {
  const role = useStored("admin_role");
  const username = useStored("admin_username");
  const [data, setData] = useState<{
    pages: CmsPage[] | null;
    tasks: TaskRead[] | null;
    models: AdminModel[] | null;
    datasetsPending: number | null;
    modelsPending: number | null;
    deletionsPending: number | null;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      adminApi.listPages(),
      adminApi.listTasks(),
      adminApi.listModels(),
      adminApi.listDatasets(),
      adminApi.listSubmissions("pending"),
      adminApi.listModelSubmissions("pending"),
      adminApi.listModelSubmissions("deletion_requested"),
    ]).then(
      ([
        pages,
        tasks,
        models,
        datasets,
        datasetQueue,
        modelQueue,
        deletions,
      ]) => {
        if (!active) return;
        setData({
          pages:
            pages.status === "fulfilled" &&
            tasks.status === "fulfilled" &&
            datasets.status === "fulfilled"
              ? cmsPages(pages.value, tasks.value, datasets.value)
              : null,
          tasks: tasks.status === "fulfilled" ? tasks.value : null,
          models: models.status === "fulfilled" ? models.value : null,
          datasetsPending:
            datasetQueue.status === "fulfilled"
              ? datasetQueue.value.length
              : null,
          modelsPending:
            modelQueue.status === "fulfilled" ? modelQueue.value.length : null,
          deletionsPending:
            deletions.status === "fulfilled" ? deletions.value.length : null,
        });
      },
    );
    return () => {
      active = false;
    };
  }, [revision]);
  const stats = [
    {
      label: "Models",
      value: data?.models?.length,
      detail: data?.models
        ? `${data.models.reduce((sum, model) => sum + model.result_count, 0)} recorded results`
        : "Catalogue and benchmark results",
      icon: Boxes,
      href: "/admin/models",
    },
    {
      label: "Guide pages",
      value: data?.pages?.filter((page) => page.kind !== "dataset").length,
      detail: "Introductions and task guides",
      icon: BookOpen,
      href: "/admin/pages",
    },
    {
      label: "Dataset guides",
      value: data?.pages?.filter((page) => page.kind === "dataset").length,
      detail: "Shared dataset documentation",
      icon: Database,
      href: "/admin/pages",
    },
    {
      label: "Benchmark tasks",
      value: data?.tasks?.length,
      detail: "Short descriptions and guides",
      icon: Activity,
      href: "/admin/tasks",
    },
  ];
  const actions = [
    {
      title: "Landing page",
      description: "Edit homepage text and preview your changes.",
      href: "/admin/landing",
      icon: FileText,
    },
    {
      title: "Guide pages",
      description: "Write, format and publish public documentation.",
      href: "/admin/pages",
      icon: BookOpen,
    },
    {
      title: "Models and results",
      description: "Manage catalogue details and benchmark records.",
      href: "/admin/models",
      icon: Boxes,
    },
    {
      title: "Research papers",
      description: "Curate the papers and code shown on the site.",
      href: "/admin/papers",
      icon: UploadCloud,
    },
    ...(role === "superadmin"
      ? [
          {
            title: "Accounts and access",
            description: "Grant admin access and manage member accounts.",
            href: "/admin/users",
            icon: Users,
          },
        ]
      : []),
  ];
  return (
    <AdminLayout>
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="content-eyebrow">
              {role === "superadmin" ? "Superadmin" : "Admin"} workspace
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">
              Dashboard
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Welcome back{username ? `, ${username}` : ""}. Review
              contributions and keep your research catalogue up to date.
            </p>
          </div>
          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="content-button"
          >
            View live site
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </header>
        {data && Object.values(data).some((value) => value === null) && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
          >
            Some workspace information could not be loaded.
            <button
              type="button"
              onClick={() => setRevision((value) => value + 1)}
              className="ml-3 font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}
        <section
          aria-label="Workspace overview"
          className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        >
          {stats.map(({ label, value, detail, icon: Icon, href }) => (
            <Link
              key={href + label}
              href={href}
              className="group rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-amber-300 sm:p-5"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
                  <Icon className="h-4 w-4" />
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-amber-600" />
              </div>
              <p className="mt-5 text-3xl font-semibold">{value ?? "—"}</p>
              <p className="mt-1 text-xs font-semibold">{label}</p>
              <p className="mt-2 text-xs leading-5 text-slate-500">{detail}</p>
            </Link>
          ))}
        </section>
        <section>
          <div className="mb-4 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <h2 className="text-sm font-semibold">Review queue</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {[
              {
                title: "Dataset submissions",
                count: data?.datasetsPending,
                href: "/admin/requests",
                text: "Inspect files, duplicate checks and researcher details.",
              },
              {
                title: "Model submissions",
                count: data?.modelsPending,
                href: "/admin/model-requests",
                text: "Check proposed models and their supported tasks.",
              },
              {
                title: "Model deletion requests",
                count: data?.deletionsPending,
                href: "/admin/model-requests?status=deletion_requested",
                text: "Review removal requests before changing the catalogue.",
              },
            ].map((queue) => (
              <Link
                key={queue.title}
                href={queue.href}
                className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-amber-300"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">{queue.title}</h3>
                  <span className="rounded-md bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                    {queue.count ?? "—"}
                  </span>
                </div>
                <p className="mt-3 text-xs leading-6 text-slate-500">
                  {queue.text}
                </p>
                <span className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-amber-700">
                  Open queue
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-sm font-semibold">Manage your site</h2>
            <div className="mt-4 divide-y divide-slate-100">
              {actions.map(({ title, description, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  className="group flex items-center gap-4 rounded-lg py-4"
                >
                  <Icon className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-amber-600" />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-medium">{title}</h3>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      {description}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
                </Link>
              ))}
            </div>
          </section>
          <aside className="rounded-xl border border-slate-200 bg-[#111c2d] p-6 text-white">
            <Shield className="h-6 w-6 text-amber-300" />
            <h2 className="mt-5 text-lg font-semibold">Your access</h2>
            <p className="mt-3 text-sm leading-7 text-slate-400">
              {role === "superadmin"
                ? "You can manage content, review contributions, grant admin access and manage accounts. Superadmin accounts are protected from deletion, deactivation and role changes."
                : "You can edit public content, manage models and results, and review contributions. Account permissions and direct deletion of catalogue models and datasets are reserved for superadmins."}
            </p>
            <p className="mt-6 border-t border-white/10 pt-5 text-xs leading-6 text-slate-400">
              Guide edits publish when saved. Preview your changes and check the
              public page after publishing.
            </p>
          </aside>
        </div>
      </div>
    </AdminLayout>
  );
}
