"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Boxes,
  ChevronRight,
  Database,
  FileText,
  LayoutDashboard,
  Menu,
  Shield,
  UploadCloud,
  Users,
} from "lucide-react";
import AccountMenu from "@/components/AccountMenu";
import Link from "next/link";
import { adminApi, ApiError, type AdminUser } from "@/services/api";
import { loginUrl } from "@/lib/auth-navigation";
import { saveSession } from "@/lib/session";
import { cmsPages, type CmsPage } from "@/lib/cms-pages";
import { findGuideDataset, routeSegment } from "@/lib/guide-content";
import { canonicalTaskName } from "@/lib/tasks";
import { useStorageReady, useStored } from "@/lib/stored";
import {
  MobileSidebar,
  SidebarFrame,
  SidebarLabel,
  SidebarLink,
  SidebarSection,
} from "@/components/SidebarUI";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const ready = useStorageReady();
  const token = useStored("admin_token");
  const memberToken = useStored("token");
  const [identity, setIdentity] = useState<{
    status: "ready" | "error" | "denied";
    user?: AdminUser;
  } | null>(null);
  const role = identity?.user?.role ?? "";
  const [catalog, setCatalog] = useState<{
    pages: CmsPage[];
    loading: boolean;
    error: boolean;
  }>({ pages: [], loading: true, error: false });
  const [revision, setRevision] = useState(0);
  const [expanded, setExpanded] = useState<{
    path: string;
    guides?: boolean;
    datasets?: boolean;
  }>({ path: "" });
  const decodedPath = routeSegment(pathname);
  const isDatasetEditor = decodedPath.startsWith(
    "/admin/pages/guide/datasets/",
  );
  const guidesOpen =
    expanded.path === pathname && expanded.guides !== undefined
      ? expanded.guides
      : pathname.startsWith("/admin/pages") && !isDatasetEditor;
  const datasetsOpen =
    expanded.path === pathname && expanded.datasets !== undefined
      ? expanded.datasets
      : isDatasetEditor;
  const toggle = (key: "guides" | "datasets", open: boolean) =>
    setExpanded((prev) => ({
      ...(prev.path === pathname ? prev : {}),
      path: pathname,
      [key]: !open,
    }));
  const closeMobile = () => setMobileOpen(false);

  useEffect(() => {
    if (!ready) return;
    const credential = token || memberToken;
    if (!credential) {
      router.replace(
        loginUrl(window.location.pathname + window.location.search),
      );
      return;
    }
    let active = true;
    adminApi
      .getMe()
      .then((user) => {
        if (!active) return;
        saveSession({
          access_token: credential,
          username: user.username,
          role: user.role,
        });
        setIdentity({ status: "ready", user });
      })
      .catch((error) => {
        if (active)
          setIdentity({
            status:
              error instanceof ApiError && error.status === 403
                ? "denied"
                : "error",
          });
      });
    return () => {
      active = false;
    };
  }, [ready, token, memberToken, router, revision]);
  useEffect(() => {
    if (identity?.status !== "ready") return;
    let active = true;
    Promise.all([
      adminApi.listPages(),
      adminApi.listTasks(),
      adminApi.listDatasets(),
    ])
      .then(([pages, tasks, datasets]) => {
        if (active)
          setCatalog({
            pages: cmsPages(pages, tasks, datasets),
            loading: false,
            error: false,
          });
      })
      .catch(() => {
        if (active) setCatalog({ pages: [], loading: false, error: true });
      });
    return () => {
      active = false;
    };
  }, [revision, identity]);
  const guides = useMemo(
    () =>
      catalog.pages
        .filter((p) => p.kind !== "dataset")
        .sort(
          (a, b) =>
            (a.kind === "page" ? a.record.sort_order : 10) -
              (b.kind === "page" ? b.record.sort_order : 10) ||
            a.title.localeCompare(b.title),
        ),
    [catalog.pages],
  );
  const datasets = useMemo(
    () =>
      catalog.pages
        .filter((p) => p.kind === "dataset")
        .sort((a, b) => a.title.localeCompare(b.title)),
    [catalog.pages],
  );
  const editingCurrent = (page: CmsPage) =>
    page.kind === "dataset" && isDatasetEditor
      ? findGuideDataset(
          datasets.flatMap((p) => (p.kind === "dataset" ? [p.record] : [])),
          decodedPath.split("/").slice(6).join("/"),
        )?.id === page.record.id
      : page.kind === "task" &&
          decodedPath.startsWith("/admin/pages/guide/") &&
          !isDatasetEditor
        ? canonicalTaskName(decodedPath.split("/").at(-1) || "") ===
          canonicalTaskName(page.record.name)
        : decodedPath === `/admin/pages/${page.slug}`;
  const readStatus = catalog.loading ? (
    <div
      role="status"
      aria-label="Loading admin navigation"
      className="space-y-2 p-3 motion-safe:animate-pulse"
    >
      <span className="sr-only">Loading pages…</span>
      <div className="h-3 rounded bg-white/10" />
      <div className="h-3 w-3/4 rounded bg-white/10" />
    </div>
  ) : catalog.error ? (
    <div role="status" className="px-2 py-2 text-xs leading-5 text-slate-400">
      Page navigation is unavailable.
      <button
        type="button"
        onClick={() => setRevision((n) => n + 1)}
        className="ml-1 text-amber-300 underline"
      >
        Try again
      </button>
    </div>
  ) : null;
  const renderSidebar = (mobile = false) => (
    <SidebarFrame
      activeKey={`${pathname}:${catalog.loading}`}
      admin
      onClose={mobile ? closeMobile : undefined}
      footer={
        <>
          <SidebarLink
            href="/"
            label="View public site"
            icon={ArrowUpRight}
            external
          />
        </>
      }
    >
      <nav aria-label="Admin navigation" className="space-y-1">
        <SidebarLabel>Administration</SidebarLabel>
        <SidebarLink
          href="/admin"
          label="Dashboard"
          icon={LayoutDashboard}
          active={pathname === "/admin"}
          onSelect={closeMobile}
        />
        <SidebarLink
          href="/admin/models"
          label="Models"
          icon={Boxes}
          active={pathname.startsWith("/admin/models")}
          onSelect={closeMobile}
        />
        <SidebarLink
          href="/admin/requests"
          label="Dataset Requests"
          icon={Database}
          active={pathname.startsWith("/admin/requests")}
          onSelect={closeMobile}
        />
        <SidebarLink
          href="/admin/model-requests"
          label="Model Requests"
          icon={UploadCloud}
          active={pathname.startsWith("/admin/model-requests")}
          onSelect={closeMobile}
        />
        <SidebarLabel>Content studio</SidebarLabel>
        <SidebarLink
          href="/admin/landing"
          label="Landing Page"
          icon={FileText}
          active={pathname.startsWith("/admin/landing")}
          onSelect={closeMobile}
        />
        <SidebarSection
          title="Guide pages"
          href="/admin/pages"
          icon={BookOpen}
          open={guidesOpen}
          onToggle={() => toggle("guides", guidesOpen)}
          selected={pathname.startsWith("/admin/pages") && !isDatasetEditor}
          current={pathname === "/admin/pages"}
          onSelect={closeMobile}
        >
          {readStatus ||
            guides.map((page) => (
              <SidebarLink
                key={page.slug}
                href={`/admin/pages/${encodeURIComponent(page.slug)}`}
                label={
                  page.kind === "page"
                    ? page.record.breadcrumb_label || page.title
                    : page.title
                }
                nested
                active={editingCurrent(page)}
                onSelect={closeMobile}
              />
            ))}
          {!readStatus && guides.length === 0 && (
            <p className="px-3 py-2 text-xs text-slate-500">
              No guides available.
            </p>
          )}
        </SidebarSection>
        <SidebarSection
          title="Dataset guides"
          icon={Database}
          open={datasetsOpen}
          onToggle={() => toggle("datasets", datasetsOpen)}
          selected={isDatasetEditor}
        >
          {readStatus ||
            datasets.map((page) => (
              <SidebarLink
                key={page.slug}
                href={`/admin/pages/${encodeURIComponent(page.slug)}`}
                label={page.title}
                nested
                active={editingCurrent(page)}
                onSelect={closeMobile}
              />
            ))}
          {!readStatus && datasets.length === 0 && (
            <p className="px-3 py-2 text-xs text-slate-500">
              No dataset guides available.
            </p>
          )}
        </SidebarSection>
        <SidebarLink
          href="/admin/tasks"
          label="Task Descriptions"
          icon={Activity}
          active={pathname.startsWith("/admin/tasks")}
          onSelect={closeMobile}
        />
        <SidebarLink
          href="/admin/papers"
          label="Research Papers"
          icon={BookOpen}
          active={pathname.startsWith("/admin/papers")}
          onSelect={closeMobile}
        />
        {role === "superadmin" && (
          <>
            <SidebarLabel>Access</SidebarLabel>
            <SidebarLink
              href="/admin/users"
              label="Accounts and access"
              icon={Users}
              active={pathname.startsWith("/admin/users")}
              onSelect={closeMobile}
            />
          </>
        )}
      </nav>
    </SidebarFrame>
  );

  if (!identity || !ready || !(token || memberToken))
    return (
      <div
        role="status"
        className="flex h-screen items-center justify-center bg-slate-50 text-sm text-slate-500"
      >
        Checking admin access…
      </div>
    );
  if (identity.status !== "ready")
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50 p-5">
        <div className="w-full max-w-md space-y-5 rounded-2xl border border-slate-200 bg-white p-8">
          <Shield className="h-7 w-7 text-amber-600" />
          <h1 className="text-2xl font-semibold text-slate-900">
            {identity.status === "denied"
              ? "Admin access required"
              : "We could not check your access"}
          </h1>
          <p role="alert" className="text-sm leading-6 text-slate-500">
            {identity.status === "denied"
              ? "Your account does not have admin permissions. A superadmin can grant access."
              : "The server may be unavailable. Your session is preserved; try again in a moment."}
          </p>
          {identity.status === "error" && (
            <button
              type="button"
              className="content-button content-button-primary"
              onClick={() => setRevision((n) => n + 1)}
            >
              Try again
            </button>
          )}
          <Link href="/account" className="content-button">
            My account
          </Link>
          <Link href="/" className="content-button">
            Back to site
          </Link>
        </div>
      </div>
    );
  const title =
    (
      {
        landing: "Landing Page",
        models: "Models",
        requests: "Dataset Requests",
        "model-requests": "Model Requests",
        pages: "Guide Pages",
        tasks: "Task Descriptions",
        papers: "Research Papers",
        users: "Accounts and access",
      } as Record<string, string>
    )[pathname.split("/")[2]] || "Dashboard";
  return (
    <div className="admin-workspace flex h-dvh overflow-hidden bg-slate-50">
      <aside
        aria-label="Admin sidebar"
        className="hidden w-[264px] shrink-0 md:block"
      >
        {renderSidebar()}
      </aside>
      {mobileOpen && (
        <MobileSidebar admin onClose={closeMobile}>
          {renderSidebar(true)}
        </MobileSidebar>
      )}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 md:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open admin navigation"
              aria-haspopup="dialog"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-amber-600 md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-xs text-slate-400">
              <Shield className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>Admin</span>
              <ChevronRight className="h-3 w-3 shrink-0" />
              <span className="truncate font-medium text-slate-700">
                {title}
              </span>
            </div>
          </div>
          <AccountMenu admin />
        </header>
        <main
          id="admin-main-content"
          className="main-scrollbar min-w-0 flex-1 overflow-y-auto p-5 md:p-7"
        >
          {pathname.startsWith("/admin/users") && role !== "superadmin" ? (
            <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8">
              <Shield className="h-7 w-7 text-amber-600" />
              <h1 className="mt-5 text-2xl font-semibold text-slate-900">
                Superadmin access required
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                Admins can manage content and review submissions. Only
                superadmins can manage accounts and permissions.
              </p>
              <Link href="/admin" className="content-button mt-6">
                Back to dashboard
              </Link>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}
