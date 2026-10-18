"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, Code2, Star } from "lucide-react";
import { contentApi, type ResearchPaper } from "@/services/api";
import { useSiteSearch } from "@/components/SiteSearch";
import { matchesSearch } from "@/lib/site-search";
import { RESEARCH_AREAS, paperResearchAreas } from "@/lib/paper-tasks";

export default function ResearchPapers() {
  const [papers, setPapers] = useState<ResearchPaper[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { query, setQuery } = useSiteSearch();
  const [category, setCategory] = useState("");
  const [venue, setVenue] = useState("");
  const [withCode, setWithCode] = useState(false);
  useEffect(() => {
    let active = true;
    contentApi
      .listPapers()
      .then((data) => {
        if (active) {
          setPapers(data);
          setError(false);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  useEffect(() => {
    if (papers && /^#paper-\d+$/.test(window.location.hash))
      document
        .getElementById(window.location.hash.slice(1))
        ?.scrollIntoView({ block: "center" });
  }, [papers]);
  const filtered = (papers ?? [])
    .filter((paper) => {
      const areas = paperResearchAreas(paper);
      const labels = RESEARCH_AREAS.filter((area) =>
        areas.includes(area.name),
      ).map((area) => area.title);
      return (
        (!category || areas.some((name) => name === category)) &&
        (!venue || paper.venue === venue) &&
        (!withCode || !!paper.code) &&
        matchesSearch(
          query,
          paper.title,
          paper.category,
          paper.venue ?? "",
          ...labels,
        )
      );
    })
    .sort(
      (a, b) =>
        Number(b.starred) - Number(a.starred) || a.title.localeCompare(b.title),
    );
  const reset = () => {
    setQuery("");
    setCategory("");
    setVenue("");
    setWithCode(false);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <header className="pt-3">
        <p className="content-eyebrow">
          <BookOpen className="h-4 w-4" />
          Research papers
        </p>
        <h1 className="content-title mt-4">Time series research</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-slate-500">
          Explore papers and code across our five benchmark tasks.
        </p>
      </header>
      <section
        aria-label="Filter papers"
        className="rounded-2xl border border-slate-200 bg-white p-5"
      >
        <div className="grid items-end gap-5 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_auto]">
          <div>
            <label htmlFor="paper-category" className="content-label">
              Research area
            </label>
            <select
              id="paper-category"
              className="content-input"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All research areas</option>
              {RESEARCH_AREAS.map((area) => (
                <option key={area.name} value={area.name}>
                  {area.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="paper-venue" className="content-label">
              Venue
            </label>
            <select
              id="paper-venue"
              className="content-input"
              value={venue}
              onChange={(event) => setVenue(event.target.value)}
            >
              <option value="">All venues</option>
              {[
                ...new Set(
                  (papers ?? [])
                    .map((paper) => paper.venue)
                    .filter((value): value is string => !!value),
                ),
              ]
                .sort()
                .map((value) => (
                  <option key={value}>{value}</option>
                ))}
            </select>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={withCode}
              onChange={(event) => setWithCode(event.target.checked)}
              className="h-4 w-4 accent-amber-600"
            />
            With code
          </label>
        </div>
        <p className="mt-4 text-xs leading-6 text-slate-500">
          Forecasting papers without a specified horizon appear in both
          forecasting areas.
        </p>
      </section>
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800"
        >
          The reading room is unavailable right now.
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="content-button ml-3"
          >
            Try again
          </button>
        </div>
      ) : papers === null ? (
        <div
          role="status"
          aria-label="Loading papers"
          className="h-64 animate-pulse rounded-xl bg-slate-100"
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-slate-500">
              {filtered.length} of {papers.length} papers
            </p>
            {(query || category || venue || withCode) && (
              <button
                type="button"
                onClick={reset}
                className="text-sm font-semibold text-amber-700"
              >
                Clear filters
              </button>
            )}
          </div>
          <div className="space-y-4">
            {filtered.map((paper) => (
              <article
                id={`paper-${paper.id}`}
                key={paper.id}
                className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300"
              >
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  {RESEARCH_AREAS.filter((area) =>
                    paperResearchAreas(paper).includes(area.name),
                  ).map((area) => (
                    <span
                      key={area.name}
                      className="rounded-full bg-slate-100 px-3 py-1 text-slate-600"
                    >
                      {area.title}
                    </span>
                  ))}
                  {paper.venue && <span>{paper.venue}</span>}
                  {paper.starred && (
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <Star className="h-3.5 w-3.5" />
                      Featured
                    </span>
                  )}
                </div>
                <h2 className="mt-4 text-lg font-semibold leading-7 tracking-tight text-slate-900">
                  {paper.title}
                </h2>
                <div className="mt-5 flex flex-wrap gap-3">
                  {paper.url && (
                    <a
                      href={paper.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="content-button"
                      aria-label={`Read paper: ${paper.title}`}
                    >
                      Read paper
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                  )}
                  {paper.code && (
                    <a
                      href={paper.code}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="content-button"
                      aria-label={`View code: ${paper.title}`}
                    >
                      <Code2 className="h-4 w-4" />
                      View code
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
          {!filtered.length && (
            <p className="rounded-xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-500">
              {papers.length
                ? "No papers match these filters. Try another task or clear your filters."
                : "Published research papers will appear here."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
