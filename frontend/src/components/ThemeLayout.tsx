"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  TrendingUp,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Compass,
  FileText,
  Database,
  Search,
  User,
} from "lucide-react";
import AccountMenu from "@/components/AccountMenu";
import { useSiteSearch } from "@/components/SiteSearch";
import { matchesSearch } from "@/lib/site-search";
import { paperResearchAreas, RESEARCH_AREAS } from "@/lib/paper-tasks";
import { GUIDE_CONTENT_READY } from "@/components/DynamicGuidePage";
import {
  datasetGuideHref,
  findGuideDataset,
  headingIds,
  routeSegment,
} from "@/lib/guide-content";
import {
  canonicalTaskName,
  taskLabel,
  taskSlug,
  useTaskConfigs,
} from "@/lib/tasks";
import { setStored, useStored } from "@/lib/stored";
import { BENCHMARK_TASKS, benchmarkTasks } from "@/lib/benchmark-catalog";
import {
  api,
  contentApi,
  type DatasetRead,
  type ResearchPaper,
  type ModelRead,
} from "@/services/api";
import {
  MobileSidebar,
  SidebarFrame,
  SidebarLabel,
  SidebarLink,
  SidebarSection,
} from "@/components/SidebarUI";

type NavLink = { name: string; href: string };
/** A collapsible group of links, labelled by task name. */
type NavGroup = { name: string; items: NavLink[] };

interface SearchItem {
  title: string;
  category: "Guide" | "Dataset" | "Leaderboard" | "Paper" | "Model";
  href: string;
  snippet: string;
}

// Entries that are not derivable from a task: hand-written anchors into the
// introduction and the two worked dataset examples. Per-task guide and
// leaderboard entries are generated from /tasks/config in `searchIndex` below.
const STATIC_SEARCH_INDEX: SearchItem[] = [
  {
    title: "Overall model comparison",
    category: "Leaderboard",
    href: "/leaderboard/overall",
    snippet: "Compare model rankings across every task.",
  },
  {
    title: "Introduction to Time Series",
    category: "Guide",
    href: "/guide/introduction",
    snippet: "Explore the components of time series.",
  },
  {
    title: "Guide overview",
    category: "Guide",
    href: "/guide",
    snippet: "Task definitions and evaluation guides.",
  },
  {
    title: "Dataset library",
    category: "Dataset",
    href: "/guide/datasets",
    snippet: "Browse published datasets and documentation.",
  },
  {
    title: "Research papers",
    category: "Guide",
    href: "/papers",
    snippet: "Curated time-series papers and code.",
  },
  {
    title: "Benchmark directory",
    category: "Leaderboard",
    href: "/leaderboard",
    snippet: "Explore tasks, datasets, metrics and experiment results.",
  },
];

/** Legacy guide URL aliases, filtered against the published catalogue below.
 * Newly published datasets also appear, using their canonical dataset names. */
const DATASET_NAV: NavGroup[] = [
  {
    name: "long_term_forecasting",
    items: [
      { name: "ETTm1", href: "/guide/datasets/long-term-forecasting/ettm1" },
      { name: "ETTm2", href: "/guide/datasets/long-term-forecasting/ettm2" },
      { name: "ETTh1", href: "/guide/datasets/long-term-forecasting/etth1" },
      { name: "ETTh2", href: "/guide/datasets/long-term-forecasting/etth2" },
      {
        name: "Weather",
        href: "/guide/datasets/long-term-forecasting/weather",
      },
      {
        name: "Electricity",
        href: "/guide/datasets/long-term-forecasting/electricity",
      },
      {
        name: "Traffic",
        href: "/guide/datasets/long-term-forecasting/traffic",
      },
      {
        name: "Exchange",
        href: "/guide/datasets/long-term-forecasting/exchange",
      },
      { name: "ILI", href: "/guide/datasets/long-term-forecasting/ili" },
      { name: "PEMS03", href: "/guide/datasets/long-term-forecasting/pemso3" },
      { name: "PEMS04", href: "/guide/datasets/long-term-forecasting/pemso4" },
      { name: "PEMS07", href: "/guide/datasets/long-term-forecasting/pemso7" },
      { name: "PEMS08", href: "/guide/datasets/long-term-forecasting/pemso8" },
    ],
  },
  {
    name: "short_term_forecasting",
    items: [
      {
        name: "M4-Yearly",
        href: "/guide/datasets/short-term-forecasting/m4-yearly",
      },
      {
        name: "M4-Quarterly",
        href: "/guide/datasets/short-term-forecasting/m4-quarterly",
      },
      {
        name: "M4-Monthly",
        href: "/guide/datasets/short-term-forecasting/m4-monthly",
      },
      {
        name: "M4-Weekly",
        href: "/guide/datasets/short-term-forecasting/m4-weekly",
      },
      {
        name: "M4-Daily",
        href: "/guide/datasets/short-term-forecasting/m4-daily",
      },
      {
        name: "M4-Hourly",
        href: "/guide/datasets/short-term-forecasting/m4-hourly",
      },
    ],
  },
  {
    name: "imputation",
    items: [
      { name: "ETTh1", href: "/guide/datasets/imputation/etth1" },
      { name: "ETTh2", href: "/guide/datasets/imputation/etth2" },
      { name: "ETTm1", href: "/guide/datasets/imputation/ettm1" },
      { name: "ETTm2", href: "/guide/datasets/imputation/ettm2" },
      { name: "Electricity", href: "/guide/datasets/imputation/electricity" },
      { name: "Weather", href: "/guide/datasets/imputation/weather" },
    ],
  },
  {
    name: "classification",
    items: [
      {
        name: "EthanolConcentration",
        href: "/guide/datasets/classification/ethanol-concentration",
      },
      {
        name: "FaceDetection",
        href: "/guide/datasets/classification/face-detection",
      },
      {
        name: "Handwriting",
        href: "/guide/datasets/classification/handwriting",
      },
      { name: "Heartbeat", href: "/guide/datasets/classification/heartbeat" },
      {
        name: "JapaneseVowels",
        href: "/guide/datasets/classification/japanese-vowels",
      },
      { name: "PEMS-SF", href: "/guide/datasets/classification/pems-sf" },
      {
        name: "SelfRegulationSCP1",
        href: "/guide/datasets/classification/selfregulationscp1",
      },
      {
        name: "SelfRegulationSCP2",
        href: "/guide/datasets/classification/selfregulationscp2",
      },
      {
        name: "SpokenArabicDigits",
        href: "/guide/datasets/classification/spokenarabicdigits",
      },
      {
        name: "UWaveGestureLibrary",
        href: "/guide/datasets/classification/uwavegesturelibrary",
      },
    ],
  },
  {
    name: "anomaly_detection",
    items: [
      { name: "SMD", href: "/guide/datasets/anomaly-detection/smd" },
      { name: "MSL", href: "/guide/datasets/anomaly-detection/msl" },
      { name: "SMAP", href: "/guide/datasets/anomaly-detection/smap" },
      { name: "SWaT", href: "/guide/datasets/anomaly-detection/swat" },
      { name: "PSM", href: "/guide/datasets/anomaly-detection/psm" },
    ],
  },
];

export default function ThemeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // Admin and login routes bring their own chrome. This is a separate
  // component so SiteChrome's hooks stay unconditional — the check used to be an
  // early return sitting above every useState in the same function.
  if (
    pathname.startsWith("/admin") ||
    pathname === "/login"
  ) {
    return <>{children}</>;
  }
  return <SiteChrome pathname={pathname}>{children}</SiteChrome>;
}

function SiteChrome({
  pathname,
  children,
}: {
  pathname: string;
  children: React.ReactNode;
}) {
  // Task tabs, guide links and search entries all come from task_metrics via
  // GET /tasks/config, so a task an admin adds appears in the nav on its own.
  const { configs: registeredTasks, loading: tasksLoading } = useTaskConfigs();
  const configs = useMemo(
    () =>
      tasksLoading
        ? []
        : registeredTasks.length
          ? registeredTasks
          : BENCHMARK_TASKS,
    [tasksLoading, registeredTasks],
  );
  const [datasetCatalog, setDatasetCatalog] = useState<DatasetRead[] | null>(
    null,
  );
  const [datasetError, setDatasetError] = useState(false);
  const [datasetRevision, setDatasetRevision] = useState(0);
  useEffect(() => {
    let active = true;
    api
      .getDatasets()
      .then((data) => {
        if (active) {
          setDatasetCatalog(data);
          setDatasetError(false);
        }
      })
      .catch(() => {
        if (active) setDatasetError(true);
      });
    return () => {
      active = false;
    };
  }, [datasetRevision]);
  const datasetGroups = useMemo<NavGroup[]>(() => {
    if (!datasetCatalog) return [];
    const used = new Set<number>();
    const groups = DATASET_NAV.map((group) => ({
      ...group,
      items: group.items.flatMap((item) => {
        const dataset = findGuideDataset(
          datasetCatalog,
          item.name === "Electricity" ? "ECL" : item.name,
        );
        if (!dataset) return [];
        used.add(dataset.id);
        return [
          {
            name: dataset.name,
            href: datasetGuideHref(dataset.name, group.name),
          },
        ];
      }),
    })).filter((group) => group.items.length);
    const rest = datasetCatalog
      .filter((d) => !used.has(d.id))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (rest.length)
      groups.push({
        name: "catalog",
        items: rest.map((d) => ({
          name: d.name,
          href: datasetGuideHref(d.name),
        })),
      });
    return groups;
  }, [datasetCatalog]);
  const flatDatasets = useMemo(
    () => datasetGroups.flatMap((group) => group.items),
    [datasetGroups],
  );

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // `null` on a section means "follow the route"; an explicit toggle wins after that.
  const [guideExpanded, setGuideExpanded] = useState<{
    path: string;
    open: boolean;
  } | null>(null);
  const [tasksExpanded, setTasksExpanded] = useState<{
    path: string;
    open: boolean;
  } | null>(null);
  const [datasetsExpanded, setDatasetsExpanded] = useState<{
    path: string;
    open: boolean;
  } | null>(null);
  const [expandedDatasetTasks, setExpandedDatasetTasks] = useState<
    Record<string, boolean>
  >({});
  const [headings, setHeadings] = useState<{
    path: string;
    items: { name: string; id: string; level: number }[];
  }>({ path: "", items: [] });
  const [activeHeadingId, setActiveHeadingId] = useState<string>("");

  // Sidebar width and signed-in identity live in localStorage, read without an effect.
  const isCollapsed = useStored("sidebar-collapsed") === "true";
  const userRole = useStored("role");

  const onGuideRoute =
    pathname.startsWith("/guide") && !pathname.startsWith("/guide/datasets");
  const onDatasetRoute = pathname.startsWith("/guide/datasets");
  // Dataset group owning the current route; off-route the first group stays open.
  const routeDatasetGroup = onDatasetRoute
    ? datasetGroups.find(
        (g) => taskSlug(g.name) === routeSegment(pathname.split("/")[3] || ""),
      )?.name
    : undefined;

  // Stale headings are dropped by the path comparison, so no effect has to clear
  // them. Memoised because the observer effect below depends on the array identity.
  const dynamicSubItems = useMemo(
    () => (headings.path === pathname ? headings.items : []),
    [headings, pathname],
  );

  // Search state variables
  const { query: searchQuery, setQuery: setSearchQuery } = useSiteSearch();
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchContainerRef = React.useRef<HTMLDivElement>(null);
  const [searchCatalog, setSearchCatalog] = useState<{
    papers: ResearchPaper[];
    models: ModelRead[];
  }>({ papers: [], models: [] });
  useEffect(() => {
    let active = true;
    Promise.allSettled([contentApi.listPapers(), api.getModels()]).then(
      ([papers, models]) => {
        if (active)
          setSearchCatalog({
            papers: papers.status === "fulfilled" ? papers.value : [],
            models: models.status === "fulfilled" ? models.value : [],
          });
      },
    );
    return () => {
      active = false;
    };
  }, []);

  // Handle click outside search container
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setIsSearchFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search input Ctrl+K shortcut listener
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        const input = document.getElementById("global-search-input");
        if (input) input.focus();
        setIsSearchFocused(true);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Per-task guide and leaderboard entries are generated, so a task an admin
  // adds becomes searchable without an edit here.
  const searchIndex = useMemo<SearchItem[]>(
    () => [
      ...STATIC_SEARCH_INDEX,
      ...searchCatalog.papers.map((paper) => ({
        title: paper.title,
        category: "Paper" as const,
        href: `/papers#paper-${paper.id}`,
        snippet: [
          paper.venue,
          ...paperResearchAreas(paper).map(
            (name) => RESEARCH_AREAS.find((area) => area.name === name)?.title,
          ),
        ]
          .filter(Boolean)
          .join(" · "),
      })),
      ...searchCatalog.models.map((model) => ({
        title: model.name,
        category: "Model" as const,
        href: `/models/${encodeURIComponent(model.name)}`,
        snippet:
          model.description || "View model details and benchmark results.",
      })),
      ...flatDatasets.map((d) => ({
        title: `${d.name} Dataset Guide`,
        category: "Dataset" as const,
        href: d.href,
        snippet: `Read the published documentation for ${d.name}.`,
      })),
      ...configs.flatMap((c) => {
        const label = taskLabel(c.name);
        return [
          {
            title: `${label} Guide`,
            category: "Guide" as const,
            href: `/guide/${taskSlug(c.name)}`,
            snippet:
              c.description || `${label} concepts, datasets and metrics.`,
          },
          {
            title: `${label} Leaderboard`,
            category: "Leaderboard" as const,
            href: `/leaderboard/${encodeURIComponent(c.name)}`,
            snippet: `Overall model rankings for ${label.toLowerCase()}. ${c.metrics.map((metric) => metric.name).join(" ")}`,
          },
        ];
      }),
      ...benchmarkTasks(registeredTasks).flatMap((task) =>
        task.datasets.map((dataset) => ({
          title: `${dataset} · ${task.title}`,
          category: "Leaderboard" as const,
          href: `/leaderboard/${encodeURIComponent(task.name)}?dataset=${encodeURIComponent(dataset)}`,
          snippet: `Compare ${task.title.toLowerCase()} results on ${dataset}. ${task.metrics.map((metric) => metric.name).join(" ")}`,
        })),
      ),
    ],
    [configs, registeredTasks, flatDatasets, searchCatalog],
  );

  // Search results are a filter of the index — derived, not synced state.
  const searchResults = useMemo(() => {
    const query = searchQuery.trim();
    if (!query) return [];
    return searchIndex
      .filter((item) =>
        matchesSearch(query, item.title, item.snippet, item.category),
      )
      .slice(0, 8);
  }, [searchQuery, searchIndex]);

  // Index guide headings and populate sidebar — runs on pathname change AND when dynamic content loads
  const indexHeadings = useCallback(() => {
    if (!pathname.startsWith("/guide")) {
      setHeadings({ path: pathname, items: [] });
      return;
    }

    const headingEls = document.querySelectorAll(
      ".guide-content h2, .guide-content h3",
    );
    const items: { name: string; id: string; level: number }[] = [];

    const ids = headingIds(Array.from(headingEls, (h) => h.textContent || ""));
    headingEls.forEach((heading, index) => {
      const text = heading.textContent || "";
      const isH2 = heading.tagName.toLowerCase() === "h2";

      const id = ids[index];
      (heading as HTMLElement).id = id;

      items.push({ name: text, id, level: isH2 ? 2 : 3 });
    });

    setHeadings({ path: pathname, items });
    const targetId = routeSegment(window.location.hash.slice(1));
    if (targetId && items.some((item) => item.id === targetId)) {
      document
        .getElementById(targetId)
        ?.scrollIntoView({ block: "start", behavior: "instant" });
      setActiveHeadingId(targetId);
    } else setActiveHeadingId("");
  }, [pathname]);

  // Re-index after a route change, once the new page has had a chance to render
  useEffect(() => {
    const timer = setTimeout(indexHeadings, 200);
    return () => clearTimeout(timer);
  }, [indexHeadings]);

  // Re-index when dynamic content fires its ready event
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const handler = () => {
      clearTimeout(timer);
      timer = setTimeout(indexHeadings, 80);
    };
    window.addEventListener(GUIDE_CONTENT_READY, handler);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(GUIDE_CONTENT_READY, handler);
    };
  }, [indexHeadings]);

  // Observer to track active heading on scroll
  useEffect(() => {
    if (dynamicSubItems.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveHeadingId(entry.target.id);
          }
        });
      },
      {
        root: document.getElementById("main-content"),
        rootMargin: "-10% 0px -70% 0px",
        threshold: 0.1,
      },
    );

    dynamicSubItems.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
    };
  }, [dynamicSubItems]);

  useEffect(() => {
    if (!activeHeadingId) return;
    document
      .querySelectorAll<HTMLElement>("[data-sidebar-toc]")
      .forEach((container) => {
        const active = Array.from(
          container.querySelectorAll<HTMLElement>("[data-heading-id]"),
        ).find((link) => link.dataset.headingId === activeHeadingId);
        if (active)
          container.scrollTo({
            top: Math.max(0, active.offsetTop - container.clientHeight / 2),
            behavior: "instant",
          });
      });
  }, [activeHeadingId]);

  const toggleSidebar = () => {
    setStored("sidebar-collapsed", String(!isCollapsed));
  };

  // Guide nav — Introduction, then one entry per task. Task prose lives in
  // Task.content and the /guide/[task] route renders any of them.
  const guideSubItems: NavLink[] = useMemo(
    () => [
      { name: "Guide overview", href: "/guide" },
      { name: "1. Introduction", href: "/guide/introduction" },
      ...configs.map((c, i) => ({
        name: `${i + 2}. ${taskLabel(c.name)}`,
        href: `/guide/${taskSlug(c.name)}`,
      })),
    ],
    [configs],
  );

  const closeMobile = () => setMobileMenuOpen(false);
  const currentLink = (href: string) => {
    if (
      pathname.startsWith("/guide/datasets/") &&
      href.startsWith("/guide/datasets/")
    ) {
      const left = pathname.split("/").map(routeSegment),
        right = href.split("/").map(routeSegment);
      const selected = findGuideDataset(
        datasetCatalog ?? [],
        left.slice(4).join("/"),
      );
      const target = findGuideDataset(
        datasetCatalog ?? [],
        right.slice(4).join("/"),
      );
      return (
        !!selected &&
        !!target &&
        selected.id === target.id &&
        canonicalTaskName(left[3] || "") === canonicalTaskName(right[3] || "")
      );
    }
    const left = routeSegment(pathname).replace(/\/$/, ""),
      right = routeSegment(href).replace(/\/$/, "");
    if (left === right) return true;
    const a = left.split("/"),
      b = right.split("/");
    return (
      a.length === 3 &&
      b.length === 3 &&
      a[1] === b[1] &&
      ["guide", "leaderboard"].includes(a[1]) &&
      canonicalTaskName(a[2]) === canonicalTaskName(b[2])
    );
  };
  const navLoading = (
    <div
      role="status"
      aria-label="Loading navigation"
      className="space-y-2 px-3 py-2 motion-safe:animate-pulse"
    >
      <span className="sr-only">Loading navigation…</span>
      <div className="h-3 w-4/5 rounded bg-white/10" />
      <div className="h-3 w-3/5 rounded bg-white/10" />
    </div>
  );
  const renderSidebar = (mobile = false) => {
    const compact = !mobile && isCollapsed;
    const guideOpen =
      guideExpanded?.path === pathname ? guideExpanded.open : onGuideRoute;
    const tasksOpen =
      tasksExpanded?.path === pathname
        ? tasksExpanded.open
        : pathname.startsWith("/leaderboard");
    const datasetsOpen =
      datasetsExpanded?.path === pathname
        ? datasetsExpanded.open
        : onDatasetRoute;
    return (
      <SidebarFrame
        activeKey={`${pathname}:${datasetCatalog?.length ?? "loading"}:${configs.length}`}
        compact={compact}
        onClose={mobile ? closeMobile : undefined}
        footer={
          <>
            {userRole && (
              <SidebarLink
                href={
                  userRole === "admin" || userRole === "superadmin"
                    ? "/admin"
                    : "/account"
                }
                label={
                  userRole === "admin" || userRole === "superadmin"
                    ? "Admin panel"
                    : "My account"
                }
                icon={User}
                compact={compact}
                onSelect={closeMobile}
              />
            )}
            {!compact && (
              <div className="px-3 text-xs leading-5 text-slate-500">
                <span className="block text-slate-400">AI Research Lab</span>IIT
                Indore, India
              </div>
            )}
          </>
        }
      >
        <nav aria-label="Primary navigation" className="space-y-1">
          {!compact && <SidebarLabel>Workspace</SidebarLabel>}
          <SidebarLink
            href="/"
            label="Overview"
            icon={LayoutDashboard}
            active={pathname === "/"}
            compact={compact}
            onSelect={closeMobile}
          />
          <SidebarSection
            title="Benchmarks"
            href="/leaderboard"
            icon={TrendingUp}
            open={tasksOpen}
            onToggle={() =>
              setTasksExpanded({ path: pathname, open: !tasksOpen })
            }
            selected={pathname.startsWith("/leaderboard")}
            current={pathname === "/leaderboard"}
            compact={compact}
            onSelect={closeMobile}
          >
            <SidebarLink
              href="/leaderboard/overall"
              label="Overall comparison"
              active={pathname === "/leaderboard/overall"}
              nested
              onSelect={closeMobile}
            />
            {tasksLoading
              ? navLoading
              : configs.map((c) => (
                  <SidebarLink
                    key={c.name}
                    href={`/leaderboard/${encodeURIComponent(c.name)}`}
                    label={taskLabel(c.name)}
                    active={currentLink(
                      `/leaderboard/${encodeURIComponent(c.name)}`,
                    )}
                    nested
                    onSelect={closeMobile}
                  />
                ))}
          </SidebarSection>
          {!compact && <SidebarLabel>Resources</SidebarLabel>}
          <SidebarSection
            title="Time Series Guide"
            href="/guide"
            icon={Compass}
            open={guideOpen}
            onToggle={() =>
              setGuideExpanded({ path: pathname, open: !guideOpen })
            }
            selected={onGuideRoute}
            current={pathname === "/guide"}
            compact={compact}
            onSelect={closeMobile}
          >
            {guideSubItems
              .filter((s) => s.href !== "/guide")
              .map((sub) => (
                <SidebarLink
                  key={sub.href}
                  href={sub.href}
                  label={sub.name.replace(/^\d+\. /, "")}
                  active={currentLink(sub.href)}
                  nested
                  onSelect={closeMobile}
                />
              ))}
            {tasksLoading && navLoading}
          </SidebarSection>
          <SidebarSection
            title="Dataset guides"
            href="/guide/datasets"
            icon={Database}
            open={datasetsOpen}
            onToggle={() =>
              setDatasetsExpanded({ path: pathname, open: !datasetsOpen })
            }
            selected={onDatasetRoute}
            current={pathname === "/guide/datasets"}
            compact={compact}
            onSelect={closeMobile}
          >
            {datasetError ? (
              <div
                role="status"
                className="px-2 py-2 text-xs leading-5 text-slate-400"
              >
                Dataset navigation is unavailable.
                <button
                  type="button"
                  className="ml-1 text-amber-300 underline"
                  onClick={() => setDatasetRevision((r) => r + 1)}
                >
                  Try again
                </button>
              </div>
            ) : datasetCatalog === null ? (
              navLoading
            ) : (
              datasetGroups.map((group) => {
                const open =
                  expandedDatasetTasks[`${pathname}:${group.name}`] ??
                  routeDatasetGroup === group.name;
                return (
                  <SidebarSection
                    key={group.name}
                    title={
                      group.name === "catalog"
                        ? "Other datasets"
                        : taskLabel(group.name)
                    }
                    icon={Database}
                    open={open}
                    onToggle={() =>
                      setExpandedDatasetTasks((prev) => ({
                        ...prev,
                        [`${pathname}:${group.name}`]: !open,
                      }))
                    }
                  >
                    {group.items.map((item) => (
                      <SidebarLink
                        key={item.href}
                        href={item.href}
                        label={item.name}
                        nested
                        active={currentLink(item.href)}
                        onSelect={closeMobile}
                      />
                    ))}
                  </SidebarSection>
                );
              })
            )}
            {datasetCatalog?.length === 0 && (
              <p className="px-3 py-2 text-xs text-slate-500">
                No published datasets yet.
              </p>
            )}
          </SidebarSection>
          <SidebarLink
            href="/papers"
            label="Research Papers"
            icon={FileText}
            active={pathname === "/papers"}
            compact={compact}
            onSelect={closeMobile}
          />
        </nav>
        {!compact && dynamicSubItems.length > 0 && (
          <section
            className="mt-6 border-t border-white/[.07] pt-4"
            aria-label="On this page"
          >
            <SidebarLabel>On this page</SidebarLabel>
            <div
              data-sidebar-toc
              className="sidebar-scrollbar relative max-h-60 overflow-y-auto"
            >
              {dynamicSubItems.map((topic) => (
                <a
                  key={topic.id}
                  id={`${mobile ? "mobile-" : ""}sidebar-link-${topic.id}`}
                  data-heading-id={topic.id}
                  href={`#${encodeURIComponent(topic.id)}`}
                  aria-current={
                    activeHeadingId === topic.id ? "location" : undefined
                  }
                  className={`sidebar-topic ${topic.level === 3 ? "ml-3" : ""}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(topic.id)?.scrollIntoView({
                      behavior: window.matchMedia(
                        "(prefers-reduced-motion: reduce)",
                      ).matches
                        ? "instant"
                        : "smooth",
                      block: "start",
                    });
                    window.history.replaceState(
                      null,
                      "",
                      `#${encodeURIComponent(topic.id)}`,
                    );
                    setActiveHeadingId(topic.id);
                    closeMobile();
                  }}
                >
                  {topic.name}
                </a>
              ))}
            </div>
          </section>
        )}
      </SidebarFrame>
    );
  };

  // Prev/next pagination reads the same nav lists the sidebar renders.
  const activeGuideIndex = guideSubItems.findIndex(
    (sub) => sub.href === pathname,
  );
  const activeDatasetIndex = flatDatasets.findIndex((sub) =>
    currentLink(sub.href),
  );

  const isGuidePage = activeGuideIndex !== -1;
  const isDatasetPage = activeDatasetIndex !== -1;
  const showPagination = isGuidePage || isDatasetPage;

  const prevPage =
    isGuidePage && activeGuideIndex > 0
      ? guideSubItems[activeGuideIndex - 1]
      : isDatasetPage && activeDatasetIndex > 0
        ? flatDatasets[activeDatasetIndex - 1]
        : null;

  const nextPage =
    isGuidePage && activeGuideIndex < guideSubItems.length - 1
      ? guideSubItems[activeGuideIndex + 1]
      : isDatasetPage && activeDatasetIndex < flatDatasets.length - 1
        ? flatDatasets[activeDatasetIndex + 1]
        : null;

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-sm focus:text-slate-900 focus:shadow-lg"
      >
        Skip to content
      </a>
      <div
        className={`hidden md:flex ${isCollapsed ? "md:w-[64px]" : "md:w-[240px]"} md:flex-col md:flex-shrink-0 transition-all duration-300`}
      >
        {renderSidebar()}
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-30 flex h-14 shrink-0 items-center gap-3 border-b border-[var(--line)] bg-white/90 px-4 backdrop-blur-md md:px-5">
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-amber-600 transition-all btn-interactive"
              aria-label="Open navigation"
              aria-haspopup="dialog"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <button
              type="button"
              onClick={toggleSidebar}
              className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-amber-600 transition-all btn-interactive shadow-xs"
              title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!isCollapsed}
            >
              {isCollapsed ? (
                <PanelLeftOpen className="h-4 w-4 text-amber-600" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* The only public search input also filters the active listing. */}
          <div
            className="relative mr-auto min-w-0 flex-1 sm:max-w-sm lg:ml-3 lg:max-w-md"
            ref={searchContainerRef}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setIsSearchFocused(false);
            }}
            onKeyDown={(event) => {
              const input = document.getElementById("global-search-input");
              if (event.key === "Escape") {
                event.preventDefault();
                input?.focus();
                setIsSearchFocused(false);
              } else if (event.key === "Enter" && event.target === input) {
                const first =
                  event.currentTarget.querySelector<HTMLAnchorElement>("a");
                if (first) {
                  event.preventDefault();
                  first.click();
                }
              } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                const links = Array.from(
                  event.currentTarget.querySelectorAll<HTMLAnchorElement>("a"),
                );
                if (!links.length) return;
                event.preventDefault();
                const index = links.indexOf(
                  document.activeElement as HTMLAnchorElement,
                );
                const next =
                  event.key === "ArrowDown"
                    ? (index + 1) % links.length
                    : index < 0
                      ? links.length - 1
                      : (index - 1 + links.length) % links.length;
                links[next]?.focus();
              }
            }}
          >
            <div className="relative w-full">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Search className="h-4 w-4 text-slate-400" />
              </div>
              <input
                id="global-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchFocused(true);
                }}
                onClick={() => setIsSearchFocused(true)}
                onFocus={() => setIsSearchFocused(true)}
                aria-label="Search the site"
                aria-describedby="site-search-hint"
                placeholder="Search models, tasks, papers…"
                autoComplete="off"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 sm:pr-16 text-sm font-medium text-slate-800 placeholder-slate-400 focus:border-amber-500/80 focus:bg-white focus:outline-none focus:ring-4 focus:ring-amber-500/10 transition-all duration-300"
              />
              <span id="site-search-hint" className="sr-only">
                Filters the current listing and finds pages across the site. Use
                the arrow keys to browse results.
              </span>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 font-mono text-xs font-bold text-slate-400 shadow-sm">
                  Ctrl K
                </kbd>
              </div>

              {/* Floating Dropdown Results */}
              {isSearchFocused && searchResults.length > 0 && (
                <div className="fixed left-4 right-4 top-14 z-50 mt-2 sm:absolute sm:left-0 sm:right-auto sm:top-full sm:w-[min(360px,calc(100vw-6rem))] rounded-xl border border-slate-200 bg-white p-2 shadow-2xl backdrop-blur-md animate-fade-in">
                  <div className="px-2 py-1 text-xs font-black text-slate-400 uppercase tracking-wider border-b border-slate-100 mb-1">
                    Search Results ({searchResults.length})
                  </div>
                  <div className="space-y-0.5 max-h-[250px] overflow-y-auto sidebar-scrollbar">
                    {searchResults.map((item, idx) => {
                      const SearchLink = item.category === "Paper" ? "a" : Link;
                      return (
                        <SearchLink
                          key={`${item.href}-${idx}`}
                          href={item.href}
                          onClick={() => {
                            setSearchQuery("");
                            setIsSearchFocused(false);
                          }}
                          className="group flex flex-col gap-0.5 rounded-lg px-2.5 py-1.5 hover:bg-slate-50 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800 group-hover:text-amber-600 transition-colors leading-tight">
                              {item.title}
                            </span>
                            <span
                              className={`text-xs font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${
                                item.category === "Guide"
                                  ? "bg-amber-50 text-amber-600 border border-amber-100"
                                  : item.category === "Dataset"
                                    ? "bg-sky-50 text-sky-600 border border-sky-100"
                                    : "bg-indigo-50 text-indigo-600 border border-indigo-100"
                              }`}
                            >
                              {item.category}
                            </span>
                          </div>
                          <span className="text-xs text-slate-400 font-medium line-clamp-1 leading-snug">
                            {item.snippet}
                          </span>
                        </SearchLink>
                      );
                    })}
                  </div>
                </div>
              )}
              {isSearchFocused &&
                searchQuery.trim() !== "" &&
                searchResults.length === 0 && (
                  <div className="fixed left-4 right-4 top-14 z-50 mt-2 sm:absolute sm:left-0 sm:right-auto sm:top-full sm:w-[min(360px,calc(100vw-6rem))] rounded-xl border border-slate-200 bg-white p-4 shadow-xl text-center">
                    <span className="text-xs font-medium text-slate-400">
                      No results found for &ldquo;{searchQuery}&rdquo;
                    </span>
                  </div>
                )}
            </div>
          </div>
          <div className="shrink-0 border-l border-slate-200 pl-3 sm:pl-4">
            <AccountMenu />
          </div>
        </header>

        <main
          id="main-content"
          className="main-scrollbar flex-1 overflow-y-auto bg-[#f8f9fb] px-4 py-5 md:px-6 lg:px-8"
        >
          <div
            className={`mx-auto animate-fade-in ${pathname === "/" || pathname.startsWith("/leaderboard") || pathname.startsWith("/account") ? "max-w-[1400px]" : "max-w-4xl"}`}
          >
            {children}

            {/* Guide/Dataset Pagination Navigation */}
            {showPagination && (
              <div className="mt-12 flex flex-col sm:flex-row justify-between items-stretch gap-4 border-t border-slate-200/80 pt-8 pb-16">
                {prevPage ? (
                  <Link
                    href={prevPage.href}
                    className="group flex flex-col items-start gap-1 rounded-xl border border-slate-200 bg-white p-4 hover:border-amber-500/60 hover:shadow-lg hover:shadow-amber-500/5 transition-all duration-300 w-full sm:w-72 active:scale-[0.99]"
                  >
                    <span className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-1 group-hover:text-amber-500 transition-colors">
                      &larr; Previous Section
                    </span>
                    <span className="text-sm font-extrabold text-slate-800 group-hover:text-slate-900 leading-tight">
                      {prevPage.name}
                    </span>
                  </Link>
                ) : (
                  <div className="hidden sm:block sm:w-72" />
                )}

                {nextPage ? (
                  <Link
                    href={nextPage.href}
                    className="group flex flex-col items-end text-right gap-1 rounded-xl border border-slate-200 bg-white p-4 hover:border-amber-500/60 hover:shadow-lg hover:shadow-amber-500/5 transition-all duration-300 w-full sm:w-72 active:scale-[0.99]"
                  >
                    <span className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-1 group-hover:text-amber-500 transition-colors">
                      Next Section &rarr;
                    </span>
                    <span className="text-sm font-extrabold text-slate-800 group-hover:text-slate-900 leading-tight">
                      {nextPage.name}
                    </span>
                  </Link>
                ) : (
                  <div className="hidden sm:block sm:w-72" />
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {mobileMenuOpen && (
        <MobileSidebar onClose={closeMobile}>
          {renderSidebar(true)}
        </MobileSidebar>
      )}
    </div>
  );
}
