"use client";

import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  ChevronDown,
  LogIn,
  LogOut,
  Shield,
  User,
} from "lucide-react";
import { useStorageReady, useStored } from "@/lib/stored";
import { clearSession } from "@/lib/session";
import { loginUrl } from "@/lib/auth-navigation";

export default function AccountMenu({ admin = false }: { admin?: boolean }) {
  const pathname = usePathname();
  return <AccountControls key={pathname} admin={admin} />;
}

function AccountControls({ admin }: { admin: boolean }) {
  const ready = useStorageReady();
  const token = useStored("token");
  const adminToken = useStored("admin_token");
  const role = useStored("role");
  const adminRole = useStored("admin_role");
  const username = useStored("username");
  const adminName = useStored("admin_username");
  const name =
    (admin ? adminName || username : username || adminName) || "My account";
  const currentRole = (admin ? adminRole || role : role || adminRole) || "user";
  const isAdmin = currentRole === "admin" || currentRole === "superadmin";
  const signedIn = Boolean(token || adminToken);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();
  const router = useRouter();
  const label =
    currentRole === "superadmin"
      ? "Superadmin"
      : isAdmin
        ? "Administrator"
        : "Member";

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() =>
      menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus(),
    );
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  if (!ready)
    return (
      <div
        role="status"
        aria-label="Loading account"
        className="h-9 w-24 rounded-lg bg-slate-100 motion-safe:animate-pulse"
      >
        <span className="sr-only">Loading account…</span>
      </div>
    );
  if (!signedIn)
    return (
      <Link
        href="/login"
        className="inline-flex h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 sm:px-4"
      >
        <LogIn className="h-4 w-4 text-amber-300" aria-hidden="true" />
        Sign in
      </Link>
    );

  const itemClass =
    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium outline-none transition-colors";
  const linkClass = `${itemClass} text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus:bg-amber-50 focus:text-slate-900`;
  const followLink = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    )
      return;
    setOpen(false);
    trigger.current?.focus();
  };
  return (
    <div
      ref={root}
      className="relative shrink-0"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={`Account menu for ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={`flex h-10 max-w-[220px] items-center gap-2 rounded-xl border p-1 pr-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 ${open ? "border-amber-200 bg-amber-50/60" : "border-transparent hover:border-slate-200 hover:bg-slate-50"}`}
      >
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-xs font-bold text-amber-800"
          aria-hidden="true"
        >
          {Array.from(name)[0]?.toLocaleUpperCase()}
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="block truncate text-xs font-semibold text-slate-800">
            {name}
          </span>
          <span className="block text-[10px] text-slate-500">{label}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          ref={menu}
          id={id}
          role="menu"
          aria-label="Account options"
          className="absolute right-0 top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10"
          onKeyDown={(event) => {
            const items = Array.from(
              menu.current?.querySelectorAll<HTMLElement>(
                '[role="menuitem"]',
              ) || [],
            );
            const index = items.indexOf(document.activeElement as HTMLElement);
            let next: number;
            if (event.key === "ArrowDown") next = (index + 1) % items.length;
            else if (event.key === "ArrowUp")
              next = (index - 1 + items.length) % items.length;
            else if (event.key === "Home") next = 0;
            else if (event.key === "End") next = items.length - 1;
            else return;
            event.preventDefault();
            items[next]?.focus();
          }}
        >
          <div
            role="none"
            className="mb-1 border-b border-slate-100 px-3 py-2.5"
          >
            <p className="truncate text-sm font-semibold text-slate-900">
              {name}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{label}</p>
          </div>
          {token && (
            <Link
              role="menuitem"
              href="/account"
              onClick={followLink}
              className={linkClass}
            >
              <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
              My account
            </Link>
          )}
          {isAdmin && !admin && (
            <Link
              role="menuitem"
              href="/admin"
              onClick={followLink}
              className={linkClass}
            >
              <Shield className="h-4 w-4 text-slate-400" aria-hidden="true" />
              Admin panel
            </Link>
          )}
          {admin && (
            <Link
              role="menuitem"
              href="/"
              onClick={followLink}
              className={linkClass}
            >
              <ArrowUpRight
                className="h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              View public site
            </Link>
          )}
          <div role="none" className="mt-1 border-t border-slate-100 pt-1">
            <button
              role="menuitem"
              type="button"
              aria-label={admin ? "Sign out of admin" : "Sign out"}
              data-leaves-page="true"
              className={`${itemClass} text-red-600 hover:bg-red-50 hover:text-red-700 focus:bg-red-50 focus:text-red-700`}
              onClick={() => {
                clearSession();
                router.replace(
                  admin
                    ? loginUrl(
                        window.location.pathname + window.location.search,
                      )
                    : "/login",
                );
              }}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
