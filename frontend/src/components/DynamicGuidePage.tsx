"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { contentApi, api } from "@/services/api";
import { taskLabel } from "@/lib/tasks";
import { resolveTaskName } from "@/lib/benchmark-catalog";
import { hasGuideContent } from "@/lib/guide-content";
import { ContentState, GuideBreadcrumb, RichContent } from "./GuideUI";
import PageLoading from "./PageLoading";

export { GUIDE_CONTENT_READY } from "@/lib/guide-content";

export default function DynamicGuidePage({
  slug,
  breadcrumbLabel,
  taskName,
  fallbackContent,
}: {
  slug: string;
  breadcrumbLabel: string;
  taskName?: string;
  fallbackContent?: React.ReactNode;
}) {
  const [attempt, setAttempt] = useState(0);
  const key = `${taskName ?? slug}:${attempt}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    title: string;
    breadcrumb?: string | null;
    content: string | null;
    description?: string | null;
    task?: string;
    error?: boolean;
  } | null>(null);
  const page = loaded?.key === key ? loaded : null;
  useEffect(() => {
    let active = true;
    const request = taskName
      ? api.getTaskConfigs().then(async (configs) => {
          const name = resolveTaskName(configs, taskName);
          return configs.some((t) => t.name === name)
            ? await api.getTaskByName(name).then((t) => ({
                title: taskLabel(t.name),
                content: t.content,
                description: t.description,
                task: t.name,
              }))
            : await contentApi.getPage(slug).then((p) => ({
                title: p.title,
                content: p.content,
                breadcrumb: p.breadcrumb_label,
              }));
        })
      : contentApi.getPage(slug).then((p) => ({
          title: p.title,
          content: p.content,
          breadcrumb: p.breadcrumb_label,
        }));
    request
      .then((data) => {
        if (active) setLoaded({ key, ...data });
      })
      .catch(() => {
        if (active)
          setLoaded({
            key,
            title: breadcrumbLabel,
            content: null,
            error: true,
          });
      });
    return () => {
      active = false;
    };
  }, [key, slug, taskName, breadcrumbLabel]);

  if (!page) return <PageLoading label="Loading guide" layout="article" />;

  return (
    <div className="mx-auto max-w-4xl">
      <GuideBreadcrumb
        label={page?.breadcrumb || page?.title || breadcrumbLabel}
      />
      <article className="content-article">
        <header className="mb-8 border-b border-slate-100 pb-8">
          <div className="content-eyebrow">
            <BookOpen className="h-3.5 w-3.5" />
            {page?.task
              ? "Task guide"
              : slug === "guide/introduction"
                ? "Getting started"
                : "Guide"}
          </div>
          <h1 className="content-title mt-4">
            {page?.title || breadcrumbLabel}
          </h1>
          {page?.description && (
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-500">
              {page.description}
            </p>
          )}
          {page?.task && (
            <Link
              href={`/leaderboard/${encodeURIComponent(page.task)}`}
              className="content-button mt-5"
            >
              Explore task benchmarks
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </header>
        {hasGuideContent(page.content) ? (
          <RichContent html={page.content!} title={page.title} guide />
        ) : (
          fallbackContent || (
            <ContentState
              error={page.error}
              onRetry={() => setAttempt((a) => a + 1)}
            />
          )
        )}
      </article>
    </div>
  );
}
