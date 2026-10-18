"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Loader2,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import AdminLayout from "@/components/admin/AdminLayout";
import AdminDialog from "@/components/Dialog";
import { adminApi, errorMessage, type AdminUser } from "@/services/api";
import { useStored } from "@/lib/stored";
import {
  PasswordField,
  ProfileFields,
  type ProfileDraft,
  emptyProfile,
  profilePayload,
  passwordIsStrong,
} from "@/components/AccountFields";

const roles = ["user", "admin", "superadmin"] as const;
const roleLabel = (role: string) =>
  role === "superadmin" ? "Superadmin" : role === "admin" ? "Admin" : "Member";
function RoleBadge({ role }: { role: string }) {
  const Icon =
    role === "superadmin" ? ShieldCheck : role === "admin" ? Shield : User;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${role === "superadmin" ? "border-amber-200 bg-amber-50 text-amber-800" : role === "admin" ? "border-sky-200 bg-sky-50 text-sky-800" : "border-slate-200 bg-slate-50 text-slate-600"}`}
    >
      <Icon className="h-3 w-3" />
      {roleLabel(role)}
    </span>
  );
}
function CreateAccount({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (user: AdminUser) => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState<ProfileDraft>(emptyProfile);
  const [role, setRole] = useState("user");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!passwordIsStrong(password)) {
      setError("Choose a password that meets every requirement.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const user = await adminApi.createUser({
        username: username.trim(),
        password,
        role,
        ...profilePayload(profile),
      });
      onCreated(user);
      onClose();
    } catch (err) {
      setError(errorMessage(err, "We could not create this account."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AdminDialog
      title="Create account"
      onClose={onClose}
      busy={busy}
      className="max-w-xl"
    >
      <div className="p-5 sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <p className="content-eyebrow">Account management</p>
            <h2 className="mt-2 text-xl font-semibold">Create account</h2>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              Create a member account or grant access to the admin workspace.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            aria-label="Close create account"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <form onSubmit={submit}>
          <fieldset disabled={busy} className="min-w-0 space-y-5">
            <label className="block">
              <span className="content-label">Username</span>
              <input
                className="content-input"
                required
                minLength={3}
                maxLength={100}
                autoComplete="off"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </label>
            <PasswordField value={password} onChange={setPassword} showRules />
            <ProfileFields value={profile} onChange={setProfile} />
            <label className="block">
              <span className="content-label">Account role</span>
              <select
                aria-label="Account role"
                className="content-input"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                {roles.map((item) => (
                  <option key={item} value={item}>
                    {roleLabel(item)}
                  </option>
                ))}
              </select>
            </label>
            <p
              className={`rounded-lg p-3 text-xs leading-5 ${role === "superadmin" ? "bg-amber-50 text-amber-800" : "bg-slate-50 text-slate-500"}`}
            >
              {role === "superadmin"
                ? "Superadmins manage all accounts and permissions. This account will be protected from deletion, deactivation and role changes."
                : role === "admin"
                  ? "Admins edit content, manage models and results, and review submissions. They cannot manage accounts or delete published models and datasets."
                  : "Members manage their own profiles and submissions. They do not have access to the admin workspace."}
            </p>
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={onClose}
                className="content-button"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="content-button content-button-primary"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                {busy ? "Creating…" : "Create account"}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </AdminDialog>
  );
}
function EditAccount({
  user,
  onClose,
  onSaved,
}: {
  user: AdminUser;
  onClose: () => void;
  onSaved: (user: AdminUser) => void;
}) {
  const [role, setRole] = useState(user.role);
  const [active, setActive] = useState(user.is_active);
  const [resetPassword, setResetPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dirty =
    role !== user.role || active !== user.is_active || resetPassword;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !dirty || user.role === "superadmin") return;
    if (resetPassword && !passwordIsStrong(password)) {
      setError("Choose a password that meets every requirement.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await adminApi.updateUser(user.id, {
        ...(role !== user.role ? { role } : {}),
        ...(active !== user.is_active ? { is_active: active } : {}),
        ...(resetPassword ? { password } : {}),
      });
      onSaved(result);
      onClose();
    } catch (err) {
      setError(errorMessage(err, "We could not update this account."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AdminDialog
      title={`Manage ${user.username}`}
      onClose={onClose}
      busy={busy}
    >
      <div className="p-5 sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <p className="content-eyebrow">Permissions and access</p>
            <h2 className="mt-2 break-words text-xl font-semibold">
              {user.full_name || user.username}
            </h2>
            <p className="mt-1 text-xs text-slate-500">@{user.username}</p>
          </div>
          <button
            type="button"
            aria-label="Close account settings"
            disabled={busy}
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <form onSubmit={submit}>
          <fieldset disabled={busy} className="min-w-0 space-y-5">
            <label className="block">
              <span className="content-label">Account role</span>
              <select
                aria-label="Account role"
                className="content-input"
                value={role}
                onChange={(event) => setRole(event.target.value)}
              >
                <option value="user">Member</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <p className="text-xs leading-5 text-slate-500">
              {role === "admin"
                ? "Admin access allows content editing, model and result management, and submission review."
                : "Member access is limited to the public site, personal profile and the account’s own submissions."}
            </p>
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm">
              <input
                type="checkbox"
                className="mt-1 accent-amber-600"
                checked={active}
                onChange={(event) => setActive(event.target.checked)}
              />
              <span>
                <span className="block font-medium">Account active</span>
                <span className="mt-1 block text-xs leading-5 text-slate-500">
                  Inactive accounts cannot sign in. Deactivating an account also
                  blocks its existing sessions.
                </span>
              </span>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                className="accent-amber-600"
                checked={resetPassword}
                onChange={(event) => setResetPassword(event.target.checked)}
              />
              Set a new password
            </label>
            {resetPassword && (
              <PasswordField
                value={password}
                onChange={setPassword}
                showRules
              />
            )}
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={onClose}
                className="content-button"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!dirty}
                className="content-button content-button-primary"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                {busy ? "Saving…" : "Save permissions"}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </AdminDialog>
  );
}

export default function AdminUsersPage() {
  const role = useStored("admin_role");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [create, setCreate] = useState(false);
  const [edit, setEdit] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (role !== "superadmin") return;
    let active = true;
    adminApi
      .listUsers()
      .then((data) => {
        if (active) {
          setUsers(data);
          setError("");
        }
      })
      .catch((err) => {
        if (active) setError(errorMessage(err, "We could not load accounts."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [role, revision]);
  const remove = async () => {
    if (!deleting || deleting.role === "superadmin" || busy) return;
    setBusy(true);
    setError("");
    try {
      await adminApi.deleteUser(deleting.id);
      setUsers((values) => values.filter((user) => user.id !== deleting.id));
      setSuccess(`Account @${deleting.username} deleted.`);
      setDeleting(null);
    } catch (err) {
      setError(errorMessage(err, "We could not delete this account."));
    } finally {
      setBusy(false);
    }
  };
  const filtered = users.filter(
    (user) =>
      (filter === "all" || user.role === filter) &&
      `${user.username} ${user.full_name || ""} ${user.email || ""}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <AdminLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="content-eyebrow">Superadmin workspace</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">
              Accounts and access
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
              Manage member and admin access. Superadmin accounts stay
              protected.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreate(true)}
            className="content-button content-button-primary"
          >
            <Plus className="h-4 w-4" />
            Create account
          </button>
        </header>
        <div className="grid gap-3 sm:grid-cols-3">
          {roles.map((item) => (
            <button
              type="button"
              key={item}
              onClick={() => setFilter(filter === item ? "all" : item)}
              aria-pressed={filter === item}
              className={`rounded-xl border p-4 text-left ${filter === item ? "border-amber-300 bg-amber-50" : "border-slate-200 bg-white hover:border-slate-300"}`}
            >
              <span className="text-xs text-slate-500">
                {roleLabel(item)} accounts
              </span>
              <span className="mt-2 block text-2xl font-semibold">
                {loading
                  ? "—"
                  : users.filter((user) => user.role === item).length}
              </span>
            </button>
          ))}
        </div>
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p className="text-xs leading-6 text-amber-900">
            Only superadmins can grant or remove admin access. Superadmins
            cannot be demoted, deactivated or deleted; their passwords can only
            be changed by the account owner.
          </p>
        </div>
        {success && (
          <p
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            {success}
          </p>
        )}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
            <button
              type="button"
              className="ml-3 underline"
              onClick={() => setRevision((value) => value + 1)}
            >
              Try again
            </button>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <label className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              className="content-input content-input-search"
              aria-label="Search accounts"
              placeholder="Search name, username or email…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="text-xs text-slate-500">
            Role
            <select
              aria-label="Filter accounts by role"
              className="ml-2 rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-700"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="all">All roles</option>
              {roles.map((item) => (
                <option key={item} value={item}>
                  {roleLabel(item)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {loading ? (
          <div
            role="status"
            aria-label="Loading accounts"
            className="space-y-3"
          >
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 rounded-xl bg-slate-100 motion-safe:animate-pulse"
              />
            ))}
          </div>
        ) : !filtered.length ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-12 text-center">
            <Users className="mx-auto h-6 w-6 text-slate-400" />
            <h2 className="mt-4 font-semibold">No accounts found</h2>
            <p className="mt-2 text-sm text-slate-500">
              Try another search or choose a different role.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <ul className="divide-y divide-slate-100">
              {filtered.map((user) => (
                <li
                  key={user.id}
                  className="flex flex-wrap items-center gap-3 p-4 sm:gap-5 sm:p-5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                    <User className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold">
                      {user.full_name || user.username}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      @{user.username}
                      {user.email && ` · ${user.email}`}
                    </p>
                    <p
                      className={`mt-1 text-[10px] font-medium ${user.is_active ? "text-emerald-700" : "text-slate-400"}`}
                    >
                      {user.is_active ? "Active" : "Inactive"}
                    </p>
                  </div>
                  <RoleBadge role={user.role} />
                  {user.role === "superadmin" ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Protected
                    </span>
                  ) : (
                    <div className="ml-auto flex items-center gap-2">
                      <button
                        type="button"
                        className="content-button"
                        aria-label={`Manage ${user.username}`}
                        onClick={() => {
                          setError("");
                          setEdit(user);
                        }}
                      >
                        Manage
                      </button>
                      <button
                        type="button"
                        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete ${user.username}`}
                        onClick={() => {
                          setError("");
                          setDeleting(user);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {create && (
        <CreateAccount
          onClose={() => setCreate(false)}
          onCreated={(user) => {
            setUsers((values) => [user, ...values]);
            setSuccess(`Account @${user.username} created.`);
          }}
        />
      )}
      {edit && (
        <EditAccount
          user={edit}
          onClose={() => setEdit(null)}
          onSaved={(user) => {
            setUsers((values) =>
              values.map((value) => (value.id === user.id ? user : value)),
            );
            setSuccess(`Permissions updated for @${user.username}.`);
          }}
        />
      )}
      {deleting && (
        <AdminDialog
          title="Delete account"
          onClose={() => setDeleting(null)}
          busy={busy}
          className="max-w-md"
        >
          <div className="p-6">
            <Trash2 className="h-7 w-7 text-red-600" />
            <h2 className="mt-4 text-xl font-semibold">
              Delete @{deleting.username}?
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              This permanently deletes the account. Deactivate it from Manage if
              you only need to block access.
            </p>
            {error && (
              <p role="alert" className="mt-4 text-sm text-red-700">
                {error}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleting(null)}
                className="content-button"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={remove}
                className="content-button content-button-danger"
              >
                {busy ? "Deleting…" : "Delete account"}
              </button>
            </div>
          </div>
        </AdminDialog>
      )}
    </AdminLayout>
  );
}
