"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Database, FileText } from "lucide-react";
import { useBenchmarkCatalog } from "@/components/BenchmarkUI";
import { taskSlug } from "@/lib/tasks";
import PageLoading from "@/components/PageLoading";

export default function GuideIndex() {
  const { tasks, loading } = useBenchmarkCatalog();
  if (loading) return <PageLoading label="Loading guide directory" />;
  return (
    <div className="mx-auto max-w-4xl space-y-9">
      <header className="pt-3">
        <p className="content-eyebrow">
          <BookOpen className="h-3.5 w-3.5" />
          The guide
        </p>
        <h1 className="content-title mt-4">
          Understand the task.
          <br />
          Read the results with context.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-7 text-slate-500">
          Explore task definitions, dataset documentation and evaluation metrics
          before comparing models.
        </p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          {
            href: "/guide/introduction",
            title: "Start with the introduction",
            text: "Get familiar with the benchmark and how to use it.",
            Icon: FileText,
          },
          {
            href: "/guide/datasets",
            title: "Explore the dataset library",
            text: "Find a dataset and read its documentation.",
            Icon: Database,
          },
        ].map(({ href, title, text, Icon }) => (
          <Link
            key={href}
            href={href}
            className="group rounded-2xl border border-slate-200 bg-white p-6 hover:border-amber-400"
          >
            <Icon className="mb-5 h-5 w-5 text-amber-700" />
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{text}</p>
            <ArrowRight className="mt-5 h-4 w-4 text-slate-400 group-hover:text-amber-700" />
          </Link>
        ))}
      </div>
      <section>
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          Choose a task
        </h2>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {tasks.map((t, i) => (
            <Link
              key={t.name}
              href={`/guide/${taskSlug(t.name)}`}
              className="group flex items-start gap-4 p-5 hover:bg-slate-50"
            >
              <span className="mt-1 font-mono text-xs text-amber-700">
                {String(i + 1).padStart(2, "0")}
              </span>
              <div className="flex-1">
                <h3 className="text-sm font-semibold text-slate-900">
                  {t.title}
                </h3>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  {t.description}
                </p>
              </div>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
