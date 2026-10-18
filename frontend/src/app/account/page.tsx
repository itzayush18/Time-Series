"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Database,
  Loader2,
  Shield,
  User,
  X,
} from "lucide-react";
import AccountMenu from "@/components/AccountMenu";
import Dialog from "@/components/Dialog";
import PageLoading from "@/components/PageLoading";
import SubmissionForm from "@/components/account/SubmissionForm";
import SubmissionList from "@/components/account/SubmissionList";
import {
  authApi,
  datasetSubmissionApi,
  modelSubmissionApi,
  errorMessage,
  type DatasetSubmission,
  type ModelSubmission,
  type UserProfile,
} from "@/services/api";
import { isAdminRole, loginUrl } from "@/lib/auth-navigation";
import { saveSession } from "@/lib/session";
import { contentLink } from "@/lib/guide-content";
import { useAccountList } from "@/lib/use-account-list";

type View =
  "profile" | "datasets" | "models" | "submit-dataset" | "submit-model";
const views: Record<string, View> = {
  profile: "profile",
  overview: "profile",
  datasets: "datasets",
  submissions: "datasets",
  models: "models",
  "my-models": "models",
  "submit-dataset": "submit-dataset",
  submit: "submit-dataset",
  "submit-model": "submit-model",
};
type Action = {
  kind:
    "delete-dataset" | "delete-model" | "request-deletion" | "cancel-deletion";
  item: DatasetSubmission | ModelSubmission;
};
function AccountFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <a
        href="#account-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3"
      >
        Skip to content
      </a>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-600"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-base font-bold text-slate-900">
              T
            </span>
            <span className="truncate text-sm font-semibold">Time Series</span>
          </Link>
          <div className="flex items-center gap-5">
            <nav
              aria-label="Site navigation"
              className="hidden items-center gap-5 text-xs text-slate-500 sm:flex"
            >
              <Link href="/leaderboard" className="hover:text-slate-900">
                Benchmarks
              </Link>
              <Link href="/guide" className="hover:text-slate-900">
                Guide
              </Link>
            </nav>
            <AccountMenu />
          </div>
        </div>
      </header>
      <main
        id="account-content"
        className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-10"
      >
        {children}
      </main>
    </div>
  );
}
function AccountWorkspace() {
  const params = useSearchParams();
  const router = useRouter();
  const view = views[params.get("tab") || "profile"] || "profile";
  const section =
    view === "submit-dataset"
      ? "datasets"
      : view === "submit-model"
        ? "models"
        : view;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState("");
  const [profileLoading, setProfileLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<{ view: string; text: string } | null>(
    null,
  );
  const [editing, setEditing] = useState<ModelSubmission | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editDirty, setEditDirty] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const datasets = useAccountList(
    datasetSubmissionApi.getMySubmissions,
    Boolean(profile),
  );
  const models = useAccountList(
    modelSubmissionApi.getMySubmissions,
    Boolean(profile),
  );
  useEffect(() => {
    const credential =
      localStorage.getItem("token") || localStorage.getItem("admin_token");
    if (!credential) {
      router.replace(
        loginUrl(window.location.pathname + window.location.search),
      );
      return;
    }
    let active = true;
    authApi
      .getMe()
      .then((account) => {
        if (
          !active ||
          credential !==
            (localStorage.getItem("token") ||
              localStorage.getItem("admin_token"))
        )
          return;
        saveSession({
          access_token: credential,
          username: account.username,
          role: account.role,
        });
        setProfile(account);
        setProfileError("");
      })
      .catch((error) => {
        if (active)
          setProfileError(
            errorMessage(error, "We could not load your account."),
          );
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt, router]);
  const startAction = (kind: Action["kind"], item: Action["item"]) => {
    setAction({ kind, item });
    setReason("");
    setActionError("");
  };
  const performAction = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!action || actionBusy) return;
    setActionBusy(true);
    setActionError("");
    try {
      if (action.kind === "delete-dataset") {
        await datasetSubmissionApi.deleteSubmission(action.item.uuid);
        datasets.remove(action.item.uuid);
        setNotice({ view: "datasets", text: "Dataset draft deleted." });
      } else if (action.kind === "delete-model") {
        await modelSubmissionApi.deleteSubmission(action.item.uuid);
        models.remove(action.item.uuid);
        setNotice({ view: "models", text: "Model draft deleted." });
      } else {
        const result =
          action.kind === "request-deletion"
            ? await modelSubmissionApi.requestDeletion(
                action.item.uuid,
                reason.trim() || undefined,
              )
            : await modelSubmissionApi.cancelDeletion(action.item.uuid);
        models.upsert(result);
        setNotice({
          view: "models",
          text:
            action.kind === "request-deletion"
              ? "Deletion request sent for review."
              : "Deletion request cancelled.",
        });
      }
      setAction(null);
    } catch (error) {
      setActionError(
        errorMessage(
          error,
          "This action could not be completed. Please try again.",
        ),
      );
    } finally {
      setActionBusy(false);
    }
  };
  const closeEdit = () => {
    if (
      editBusy ||
      (editDirty && !window.confirm("Discard your unsaved model changes?"))
    )
      return;
    setEditing(null);
    setEditDirty(false);
  };
  if (profileLoading)
    return <PageLoading label="Loading your account" layout="article" />;
  if (!profile)
    return (
      <section className="mx-auto max-w-lg space-y-5 rounded-2xl border border-slate-200 bg-white p-7">
        <User className="h-7 w-7 text-amber-600" />
        <h1 className="text-2xl font-semibold">
          We could not load your account
        </h1>
        <p role="alert" className="text-sm leading-6 text-slate-500">
          {profileError || "Please sign in to open your workspace."}
        </p>
        <button
          type="button"
          className="content-button content-button-primary"
          onClick={() => {
            setProfileError("");
            setProfileLoading(true);
            setAttempt((value) => value + 1);
          }}
        >
          Try again
        </button>
        <Link href="/" className="content-button ml-2">
          Back to site
        </Link>
      </section>
    );
  const name = profile.full_name || profile.username;
  const actionTitle =
    action?.kind === "request-deletion"
      ? "Request model deletion"
      : action?.kind === "cancel-deletion"
        ? "Cancel deletion request?"
        : "Delete this draft?";
  const joined =
    profile.created_at && !Number.isNaN(Date.parse(profile.created_at))
      ? new Date(profile.created_at).toLocaleDateString(undefined, {
          month: "long",
          year: "numeric",
        })
      : null;
  return (
    <div className="space-y-7">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="content-eyebrow">Your workspace</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            My account
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            Manage your contributions and follow their review progress.
          </p>
        </div>
        {isAdminRole(profile.role) && (
          <Link href="/admin" className="content-button">
            <Shield className="h-3.5 w-3.5" />
            Admin workspace
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </header>
      <nav
        aria-label="Account sections"
        className="flex gap-6 border-b border-slate-200"
      >
        {[
          { key: "profile", label: "Profile", count: null },
          {
            key: "datasets",
            label: "Datasets",
            count:
              !datasets.loading && !datasets.error
                ? datasets.items.length
                : null,
          },
          {
            key: "models",
            label: "Models",
            count:
              !models.loading && !models.error ? models.items.length : null,
          },
        ].map(({ key, label, count }) => {
          return (
            <Link
              key={key}
              href={`/account?tab=${key}`}
              aria-current={section === key ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-2 border-b-2 pb-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-600 ${section === key ? "border-amber-500 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-800"}`}
            >
              {label}
              {count !== null && (
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                  {count}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      {notice?.view === section && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <span>{notice.text}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setNotice(null)}
            className="rounded-md p-1 text-emerald-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
      {view === "profile" && (
        <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
            <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-lg font-semibold text-amber-800"
                aria-hidden="true"
              >
                {Array.from(name)[0]?.toLocaleUpperCase()}
              </span>
              <div className="min-w-0">
                <h2 className="break-words text-lg font-semibold">{name}</h2>
                <p className="mt-1 break-all text-xs text-slate-400">
                  @{profile.username}
                </p>
              </div>
            </div>
            <dl className="mt-6 grid gap-6 sm:grid-cols-2">
              {[
                ["Email", profile.email],
                ["Education", profile.education],
                ["Phone", profile.phone],
                ["Member since", joined],
              ]
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-slate-400">{label}</dt>
                    <dd className="mt-2 break-words text-sm text-slate-700">
                      {value}
                    </dd>
                  </div>
                ))}
            </dl>
            {(profile.linkedin_url || profile.github_url) && (
              <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-5">
                {[
                  ["LinkedIn", profile.linkedin_url],
                  ["GitHub", profile.github_url],
                ].map(([label, value]) =>
                  value && contentLink(value) ? (
                    <a
                      key={label}
                      href={contentLink(value)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="content-button"
                    >
                      {label}
                      <ArrowUpRight className="h-3 w-3" />
                    </a>
                  ) : null,
                )}
              </div>
            )}
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
            <h2 className="text-sm font-semibold">Your contributions</h2>
            <p className="mt-2 text-xs leading-6 text-slate-500">
              Submitted work and feedback from reviewers.
            </p>
            <div className="mt-5 divide-y divide-slate-100">
              {[
                {
                  label: "Datasets",
                  key: "datasets",
                  data: datasets,
                  icon: Database,
                },
                { label: "Models", key: "models", data: models, icon: Box },
              ].map(({ label, key, data, icon: Icon }) => (
                <div key={key} className="py-4 first:pt-0">
                  <Link
                    href={`/account?tab=${key}`}
                    className="group flex items-center gap-3"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-50 text-slate-400">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="flex-1">
                      <span className="text-sm font-medium">{label}</span>
                      <p className="mt-1 text-[11px] text-slate-400">
                        {data.loading
                          ? "Loading submissions…"
                          : data.error
                            ? "Submissions unavailable"
                            : `${data.items.length} submitted · ${data.items.filter((item) => item.approval_status === "pending").length} pending review`}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-amber-600" />
                  </Link>
                  {data.error && (
                    <button
                      type="button"
                      onClick={data.refresh}
                      className="ml-12 mt-2 text-xs text-amber-700 underline"
                    >
                      Try again
                    </button>
                  )}
                </div>
              ))}
            </div>
            <Link
              href="/leaderboard"
              className="mt-5 inline-flex items-center gap-2 text-xs font-medium text-amber-700 hover:text-amber-800"
            >
              Explore the benchmarks
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>
        </div>
      )}
      {view === "datasets" && (
        <SubmissionList
          key="datasets"
          kind="dataset"
          {...datasets}
          onRefresh={datasets.refresh}
          onEdit={setEditing}
          onAction={startAction}
        />
      )}
      {view === "models" && (
        <SubmissionList
          key="models"
          kind="model"
          {...models}
          onRefresh={models.refresh}
          onEdit={(item) => {
            setEditing(item);
            setEditDirty(false);
            setEditBusy(false);
          }}
          onAction={startAction}
        />
      )}
      {(view === "submit-dataset" || view === "submit-model") && (
        <div className="mx-auto max-w-3xl space-y-6">
          <header>
            <Link
              href={`/account?tab=${section}`}
              className="text-xs font-medium text-slate-400 hover:text-slate-700"
            >
              ← Back to your {section}
            </Link>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight">
              Submit a {view === "submit-model" ? "model" : "dataset"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Start with the essentials. Add files, research details and
              documentation where available.
            </p>
          </header>
          <SubmissionForm
            key={view}
            kind={view === "submit-model" ? "model" : "dataset"}
            onDatasetSubmitted={(item) => {
              datasets.upsert(item);
              setNotice({
                view: "datasets",
                text: "Dataset submitted for review.",
              });
              router.push("/account?tab=datasets");
            }}
            onModelSubmitted={(item) => {
              models.upsert(item);
              setNotice({
                view: "models",
                text: "Model submitted for review.",
              });
              router.push("/account?tab=models");
            }}
          />
        </div>
      )}
      {editing && (
        <Dialog
          title="Edit model"
          busy={editBusy}
          onClose={closeEdit}
          className="max-w-3xl"
        >
          <div className="p-5 sm:p-7">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">Edit model</h2>
                <p className="mt-2 text-xs leading-6 text-slate-500">
                  Changes to {editing.name} are sent for another review.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close model editor"
                disabled={editBusy}
                onClick={closeEdit}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <SubmissionForm
              key={editing.uuid}
              kind="model"
              model={editing}
              onCancel={closeEdit}
              onBusyChange={setEditBusy}
              onDirtyChange={setEditDirty}
              onModelSubmitted={(item) => {
                models.upsert(item);
                setNotice({
                  view: "models",
                  text: "Model update submitted for review.",
                });
                setEditing(null);
                setEditBusy(false);
                setEditDirty(false);
              }}
            />
          </div>
        </Dialog>
      )}
      {action && (
        <Dialog
          title={actionTitle}
          busy={actionBusy}
          onClose={() => setAction(null)}
          className="max-w-md"
        >
          <form onSubmit={performAction} className="space-y-5 p-6">
            <div>
              <h2 className="text-xl font-semibold">{actionTitle}</h2>
              <p className="mt-3 break-words text-sm font-medium text-slate-700">
                {action.item.name}
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {action.kind === "request-deletion"
                  ? "Send a removal request to the review team. They will review it before removing the model."
                  : action.kind === "cancel-deletion"
                    ? "Keep this model and cancel the pending removal request."
                    : "This permanently deletes your pending submission and its attachment. This cannot be undone."}
              </p>
            </div>
            {action.kind === "request-deletion" && (
              <label className="block">
                <span className="content-label">Reason (optional)</span>
                <textarea
                  className="content-input resize-y"
                  rows={3}
                  disabled={actionBusy}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Help the reviewer understand your request."
                />
              </label>
            )}
            {actionError && (
              <p
                role="alert"
                className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                {actionError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="content-button"
                disabled={actionBusy}
                onClick={() => setAction(null)}
              >
                Keep{" "}
                {action.kind === "cancel-deletion" ? "request" : "submission"}
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className={`content-button ${action.kind.startsWith("delete-") ? "content-button-danger" : "content-button-primary"}`}
              >
                {actionBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                {actionBusy
                  ? "Working…"
                  : action.kind === "request-deletion"
                    ? "Send request"
                    : action.kind === "cancel-deletion"
                      ? "Cancel deletion request"
                      : "Delete draft"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
export default function AccountPage() {
  return (
    <AccountFrame>
      <Suspense
        fallback={<PageLoading label="Loading your account" layout="article" />}
      >
        <AccountWorkspace />
      </Suspense>
    </AccountFrame>
  );
}
