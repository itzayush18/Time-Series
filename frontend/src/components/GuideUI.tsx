"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ChevronRight, RefreshCw } from "lucide-react";
import {
  GUIDE_CONTENT_READY,
  guideBody,
  headingIds,
} from "@/lib/guide-content";

export function GuideBreadcrumb({
  label,
  parent,
}: {
  label: string;
  parent?: { href: string; label: string };
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-7 flex flex-wrap items-center gap-2 text-xs text-slate-500"
    >
      <Link href="/guide" className="hover:text-amber-700">
        Guide
      </Link>
      <ChevronRight className="h-3 w-3" />
      {parent && (
        <>
          <Link href={parent.href} className="hover:text-amber-700">
            {parent.label}
          </Link>
          <ChevronRight className="h-3 w-3" />
        </>
      )}
      <span aria-current="page" className="text-slate-800">
        {label}
      </span>
    </nav>
  );
}

export function RichContent({
  html,
  title,
  guide = false,
}: {
  html: string;
  title?: string;
  guide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const body = title ? guideBody(html, title) : html;
  useEffect(() => {
    if (!guide || !ref.current) return;
    const headings = [...ref.current.querySelectorAll("h2, h3")];
    const ids = headingIds(headings.map((h) => h.textContent ?? ""));
    headings.forEach((h, i) => {
      h.id = ids[i];
    });
    window.dispatchEvent(new Event(GUIDE_CONTENT_READY));
    return () => {
      window.dispatchEvent(new Event(GUIDE_CONTENT_READY));
    };
  }, [body, guide]);
  return (
    <div
      ref={ref}
      className={`rich-content ${guide ? "guide-content" : ""}`}
      dangerouslySetInnerHTML={{ __html: body }}
    />
  );
}

export function ContentState({
  error = false,
  onRetry,
}: {
  error?: boolean;
  onRetry?: () => void;
}) {
  return (
    <div
      role={error ? "alert" : "status"}
      className="rounded-2xl border border-slate-200 bg-slate-50 px-6 py-10 text-center"
    >
      <BookOpen className="mx-auto mb-3 h-6 w-6 text-slate-400" />
      <h2 className="text-base font-semibold text-slate-900">
        {error
          ? "This guide is unavailable right now"
          : "This guide is being prepared"}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        {error
          ? "Try loading it again, or explore another guide."
          : "Detailed documentation will appear here when it is published. You can still explore the available benchmarks."}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        {error && onRetry && (
          <button type="button" onClick={onRetry} className="content-button">
            <RefreshCw className="h-3.5 w-3.5" />
            Try again
          </button>
        )}
        <Link href="/leaderboard" className="content-button">
          Explore benchmarks
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
