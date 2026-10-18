"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowUpRight, Database } from "lucide-react";
import { api, type DatasetRead } from "@/services/api";
import { taskLabel } from "@/lib/tasks";
import PageLoading from "@/components/PageLoading";
import { resolveTaskName } from "@/lib/benchmark-catalog";
import {
  findGuideDataset,
  hasGuideContent,
  routeSegment,
} from "@/lib/guide-content";
import {
  ContentState,
  GuideBreadcrumb,
  RichContent,
} from "@/components/GuideUI";

export default function DatasetDetailPage() {
  const rawParams = useParams<{ task: string; dataset: string }>();
  const params = {
    task: routeSegment(rawParams.task),
    dataset: routeSegment(rawParams.dataset),
  };
  const [attempt, setAttempt] = useState(0);
  const key = `${params.task}/${params.dataset}:${attempt}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    dataset?: DatasetRead;
    task?: string;
    error?: boolean;
  } | null>(null);
  const page = loaded?.key === key ? loaded : null;
  useEffect(() => {
    let active = true;
    Promise.all([api.getDatasets(), api.getTaskConfigs()])
      .then(([datasets, tasks]) => {
        const dataset = findGuideDataset(datasets, params.dataset);
        if (active)
          setLoaded({
            key,
            dataset,
            task: resolveTaskName(tasks, params.task),
            error: !dataset,
          });
      })
      .catch(() => {
        if (active) setLoaded({ key, error: true });
      });
    return () => {
      active = false;
    };
  }, [key, params.task, params.dataset]);
  if (!page)
    return <PageLoading label="Loading dataset guide" layout="article" />;
  const dataset = page?.dataset;
  const name = dataset?.name ?? params.dataset;
  return (
    <div className="mx-auto max-w-4xl">
      <GuideBreadcrumb
        label={name}
        parent={{ href: "/guide/datasets", label: "Datasets" }}
      />
      <article className="content-article">
        <header className="mb-8 border-b border-slate-100 pb-8">
          <div className="content-eyebrow">
            <Database className="h-3.5 w-3.5" />
            Dataset guide
            {params.task !== "catalog" && ` · ${taskLabel(params.task)}`}
          </div>
          <h1 className="content-title mt-4 break-words">{name}</h1>
          {dataset?.description && (
            <p className="mt-4 text-base leading-7 text-slate-500">
              {dataset.description}
            </p>
          )}
          {dataset && (
            <dl className="mt-6 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-5 sm:grid-cols-4">
              {[
                ["Domain", dataset.domain || "Not specified"],
                ["Frequency", dataset.frequency || "Not specified"],
                ["Variables", dataset.variables_count.toLocaleString()],
                ["Time series", dataset.time_series_count.toLocaleString()],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-slate-500">{label}</dt>
                  <dd className="mt-1 break-words text-sm font-semibold text-slate-800">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {dataset && (
            <Link
              href={
                params.task === "catalog"
                  ? "/leaderboard"
                  : `/leaderboard/${encodeURIComponent(page?.task || params.task)}?dataset=${encodeURIComponent(dataset.name)}`
              }
              className="content-button mt-5"
            >
              Explore benchmarks
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </header>
        {hasGuideContent(dataset?.content) ? (
          <RichContent html={dataset!.content!} title={dataset!.name} guide />
        ) : (
          <ContentState
            error={page.error}
            onRetry={() => setAttempt((a) => a + 1)}
          />
        )}
      </article>
    </div>
  );
}
