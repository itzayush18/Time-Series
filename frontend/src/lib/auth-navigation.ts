export const isAdminRole = (role: string) =>
  role === "admin" || role === "superadmin";

/** Only return to a local page the signed-in role can use. */
export function loginDestination(next: string | null, role: string): string {
  const fallback = isAdminRole(role) ? "/admin" : "/account";
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    /[\\\u0000-\u0020]/.test(next)
  )
    return fallback;
  try {
    const url = new URL(next, "https://time-series.local");
    const path = decodeURIComponent(url.pathname);
    if (
      url.origin !== "https://time-series.local" ||
      path.startsWith("//") ||
      /[\\\u0000-\u001f\u007f]/.test(path) ||
      path === "/login" ||
      path.startsWith("/login/") ||
      path === "/admin/login"
    )
      return fallback;
    if ((path === "/admin" || path.startsWith("/admin/")) && !isAdminRole(role))
      return fallback;
    if (
      (path === "/admin/users" || path.startsWith("/admin/users/")) &&
      role !== "superadmin"
    )
      return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

export function loginUrl(next: string, expired = false): string {
  const params = new URLSearchParams();
  const pathname = next.split(/[?#]/, 1)[0];
  if (pathname === "/admin" || pathname.startsWith("/admin/"))
    params.set("mode", "admin");
  if (next.startsWith("/") && !next.startsWith("//")) params.set("next", next);
  if (expired) params.set("expired", "1");
  return `/login?${params.toString()}`;
}
