"use client";

import { removeStored, setStored } from "@/lib/stored";
import { isAdminRole } from "@/lib/auth-navigation";
import type { TokenResponse } from "@/services/api";

export function clearSession() {
  for (const key of [
    "token",
    "username",
    "role",
    "admin_token",
    "admin_username",
    "admin_role",
  ])
    removeStored(key);
}

export function saveSession(
  session: Pick<TokenResponse, "access_token" | "username" | "role">,
) {
  setStored("token", session.access_token);
  setStored("username", session.username);
  setStored("role", session.role);
  if (isAdminRole(session.role)) {
    setStored("admin_token", session.access_token);
    setStored("admin_username", session.username);
    setStored("admin_role", session.role);
  } else {
    for (const key of ["admin_token", "admin_username", "admin_role"])
      removeStored(key);
  }
}
