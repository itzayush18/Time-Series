"use client";

import {
  useEffect,
  useId,
  useRef,
  type ComponentType,
  type ReactNode,
} from "react";
import Link from "next/link";
import { ChevronDown, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";

export type SidebarIcon = ComponentType<{ className?: string }>;

export function SidebarLink({
  href,
  label,
  icon: Icon,
  active = false,
  compact = false,
  nested = false,
  onSelect,
  external = false,
}: {
  href: string;
  label: string;
  icon?: SidebarIcon;
  active?: boolean;
  compact?: boolean;
  nested?: boolean;
  onSelect?: () => void;
  external?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-label={compact ? label : undefined}
      title={compact ? label : undefined}
      aria-current={active ? "page" : undefined}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      onClick={(e) => {
        if (
          !e.defaultPrevented &&
          !external &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.shiftKey &&
          e.button === 0
        )
          onSelect?.();
      }}
      className={`sidebar-link ${compact ? "sidebar-link-compact" : ""} ${nested ? "sidebar-link-nested" : ""}`}
      data-active={active || undefined}
    >
      {Icon && <Icon className="h-[18px] w-[18px] shrink-0" />}
      {!compact && <span className="min-w-0 flex-1 break-words">{label}</span>}
    </Link>
  );
}

export function SidebarSection({
  title,
  href,
  icon: Icon,
  open,
  onToggle,
  selected,
  current,
  compact,
  onSelect,
  children,
}: {
  title: string;
  href?: string;
  icon: SidebarIcon;
  open: boolean;
  onToggle: () => void;
  selected?: boolean;
  current?: boolean;
  compact?: boolean;
  onSelect?: () => void;
  children: ReactNode;
}) {
  const id = useId();
  if (compact && href)
    return (
      <div data-section-active={selected || undefined}>
        <SidebarLink
          href={href}
          label={title}
          icon={Icon}
          compact
          active={current}
          onSelect={onSelect}
        />
      </div>
    );
  return (
    <div className="space-y-1">
      <div
        className="flex items-center gap-1"
        data-section-active={selected || undefined}
      >
        {href ? (
          <div className="min-w-0 flex-1">
            <SidebarLink
              href={href}
              label={title}
              icon={Icon}
              active={current}
              onSelect={onSelect}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            aria-label={`${open ? "Collapse" : "Expand"} ${title}`}
            aria-expanded={open}
            aria-controls={id}
            className="sidebar-link min-w-0 flex-1 text-left"
          >
            <Icon className="h-[18px] w-[18px] shrink-0" />
            <span className="min-w-0 flex-1 break-words">{title}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "" : "-rotate-90"}`}
            />
          </button>
        )}
        {href && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={`${open ? "Collapse" : "Expand"} ${title}`}
            aria-expanded={open}
            aria-controls={id}
            className="sidebar-disclosure"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${open ? "" : "-rotate-90"}`}
            />
          </button>
        )}
      </div>
      <div id={id} hidden={!open} className="sidebar-children">
        {children}
      </div>
    </div>
  );
}

export function SidebarFrame({
  compact = false,
  admin = false,
  activeKey = "",
  onToggle,
  onClose,
  children,
  footer,
}: {
  compact?: boolean;
  admin?: boolean;
  activeKey?: string;
  onToggle?: () => void;
  onClose?: () => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const container = scrollRef.current;
      const selected = container?.querySelector<HTMLElement>(
        'a[aria-current="page"]',
      );
      if (!container || !selected || !selected.getClientRects().length) return;
      const area = container.getBoundingClientRect(),
        item = selected.getBoundingClientRect();
      if (item.top < area.top + 12 || item.bottom > area.bottom - 12)
        container.scrollTop +=
          item.top - area.top - (container.clientHeight - item.height) / 2;
    });
    return () => cancelAnimationFrame(frame);
  }, [activeKey, compact]);
  return (
    <div className="app-sidebar flex h-full min-h-0 flex-col">
      <div
        className={`flex h-[76px] shrink-0 items-center gap-2 border-b border-white/[.07] ${compact ? "justify-center px-2" : "px-5"}`}
      >
        <Link
          href={admin ? "/admin" : "/"}
          onClick={onClose}
          aria-label={admin ? "Admin dashboard" : "Time Series home"}
          className={`sidebar-brand flex min-w-0 flex-1 items-center gap-3 rounded-lg ${compact ? "justify-center" : ""}`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-base font-bold text-slate-950">
            T
          </span>
          {!compact && (
            <span className="min-w-0">
              <span className="block text-sm font-semibold tracking-tight text-slate-100">
                Time Series
              </span>
              <span className="mt-1 block text-[12px] tracking-[.12em] text-slate-400">
                {admin ? "CONTENT & ADMIN" : "RESEARCH BENCHMARKS"}
              </span>
            </span>
          )}
        </Link>
        {onClose && (
          <button
            type="button"
            aria-label={admin ? "Close admin navigation" : "Close navigation"}
            onClick={onClose}
            className="sidebar-disclosure"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div
        ref={scrollRef}
        className={`sidebar-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-5 ${compact ? "px-2" : "px-3"}`}
      >
        {children}
      </div>
      <div
        className={`shrink-0 space-y-3 border-t border-white/[.07] py-4 ${compact ? "px-2" : "px-4"}`}
      >
        {footer}
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            title={compact ? "Expand sidebar" : undefined}
            className={`sidebar-link w-full text-left ${compact ? "sidebar-link-compact" : ""}`}
          >
            {compact ? (
              <PanelLeftOpen className="h-[18px] w-[18px]" />
            ) : (
              <>
                <PanelLeftClose className="h-[18px] w-[18px]" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export function SidebarLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 mt-5 px-3 text-[12px] font-medium uppercase tracking-[.14em] text-slate-400 first:mt-0">
      {children}
    </p>
  );
}

/** A native modal supplies focus containment and makes the underlying page inert. */
export function MobileSidebar({
  admin = false,
  onClose,
  children,
}: {
  admin?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    const media = window.matchMedia("(min-width: 768px)");
    const resize = () => {
      if (media.matches) close.current();
    };
    media.addEventListener("change", resize);
    return () => {
      media.removeEventListener("change", resize);
      dialog?.close();
      opener?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={admin ? "Admin navigation" : "Site navigation"}
      className="sidebar-dialog"
      onKeyDown={(e) => {
        if (e.key !== "Tab") return;
        const items = Array.from(
          e.currentTarget.querySelectorAll<HTMLElement>(
            "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]",
          ),
        ).filter(
          (item) => item.tabIndex >= 0 && item.getClientRects().length > 0,
        );
        const first = items[0],
          last = items.at(-1);
        if (!first || !last) {
          e.preventDefault();
          return;
        }
        if (
          e.shiftKey &&
          (document.activeElement === first ||
            document.activeElement === e.currentTarget)
        ) {
          e.preventDefault();
          last.focus();
        } else if (
          !e.shiftKey &&
          (document.activeElement === last ||
            document.activeElement === e.currentTarget)
        ) {
          e.preventDefault();
          first.focus();
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        )
          onClose();
      }}
    >
      {children}
    </dialog>
  );
}
