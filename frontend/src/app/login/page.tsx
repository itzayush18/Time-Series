"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  LogIn,
  Shield,
  User,
  UserPlus,
} from "lucide-react";
import { authApi, errorMessage, type UserProfile } from "@/services/api";
import { clearSession, saveSession } from "@/lib/session";
import { isAdminRole, loginDestination } from "@/lib/auth-navigation";
import {
  PasswordField,
  ProfileFields,
  type ProfileDraft,
  emptyProfile,
  profilePayload,
  passwordIsStrong,
} from "@/components/AccountFields";

function LoginForm({
  admin,
  next,
  expired,
}: {
  admin: boolean;
  next: string | null;
  expired: boolean;
}) {
  const router = useRouter();
  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [profile, setProfile] = useState<ProfileDraft>(emptyProfile);
  const [checking, setChecking] = useState(true);
  const [existing, setExisting] = useState<UserProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const alert = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    const restore = async () => {
      const token =
        localStorage.getItem("token") || localStorage.getItem("admin_token");
      if (!token) {
        if (active) setChecking(false);
        return;
      }
      try {
        const account = await authApi.getMe();
        if (!active) return;
        saveSession({
          access_token: token,
          username: account.username,
          role: account.role,
        });
        if (admin && !isAdminRole(account.role)) {
          setExisting(account);
          setChecking(false);
        } else router.replace(loginDestination(next, account.role));
      } catch {
        if (active) {
          setChecking(false);
          setError("We could not restore your session. Please sign in again.");
        }
      }
    };
    void restore();
    return () => {
      active = false;
    };
  }, [admin, next, router]);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  const modeHref = (mode: boolean) => {
    const params = new URLSearchParams();
    if (mode) params.set("mode", "admin");
    if (next) params.set("next", next);
    return "/login" + (params.size ? `?${params}` : "");
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending.current) return;
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    if (register && !passwordIsStrong(password)) {
      setError(
        "Choose a password that meets the requirements below the field.",
      );
      return;
    }
    if (register && password !== confirmation) {
      setError("Your passwords do not match.");
      return;
    }
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const session = register
        ? await authApi.register({
            username: username.trim(),
            password,
            ...profilePayload(profile),
          })
        : await authApi.login(username.trim(), password, admin);
      saveSession(session);
      router.replace(loginDestination(next, session.role));
    } catch (err) {
      setError(
        errorMessage(
          err,
          register
            ? "We could not create your account. Please try again."
            : "We could not sign you in. Check your details and try again.",
        ),
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  if (checking)
    return (
      <div
        role="status"
        className="flex min-h-80 flex-col items-center justify-center gap-3 text-sm text-slate-500"
      >
        <Loader2 className="h-6 w-6 animate-spin text-amber-600" />
        Checking your session…
      </div>
    );
  if (existing)
    return (
      <div className="space-y-5">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <Shield className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Admin access required
        </h1>
        <p className="text-sm leading-6 text-slate-500">
          You are signed in as{" "}
          <strong className="text-slate-700">{existing.username}</strong>. This
          account has member access. An existing superadmin can grant admin
          access.
        </p>
        <Link
          href="/account"
          className="content-button content-button-primary w-full"
        >
          Go to my account
          <ArrowRight className="h-4 w-4" />
        </Link>
        <button
          type="button"
          className="content-button w-full"
          onClick={() => {
            clearSession();
            setExisting(null);
          }}
        >
          Use another account
        </button>
      </div>
    );
  return (
    <>
      {!register && (
        <div
          className="mb-7 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
          aria-label="Sign-in destination"
        >
          {[
            [false, "Member"],
            [true, "Admin"],
          ].map(([mode, label]) => (
            <Link
              key={String(mode)}
              href={modeHref(Boolean(mode))}
              aria-current={admin === mode ? "page" : undefined}
              aria-disabled={busy}
              onClick={(event) => {
                if (busy) event.preventDefault();
              }}
              className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-amber-600 ${admin === mode ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
            >
              {mode ? (
                <Shield className="h-3.5 w-3.5" />
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
              {label}
            </Link>
          ))}
        </div>
      )}
      <p className="content-eyebrow">
        {register
          ? "Join the community"
          : admin
            ? "Administration"
            : "Your workspace"}
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
        {register
          ? "Create an account"
          : admin
            ? "Admin sign in"
            : "Welcome back"}
      </h1>
      <p className="mb-7 mt-3 text-sm leading-6 text-slate-500">
        {register
          ? "Share datasets and models, and follow your submissions from one place."
          : admin
            ? "Sign in with an admin or superadmin account to manage content and review submissions."
            : "Sign in to manage your profile and your dataset and model submissions."}
      </p>
      {expired && !error && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          Your session expired. Sign in to continue where you left off.
        </div>
      )}
      {error && (
        <div
          ref={alert}
          role="alert"
          tabIndex={-1}
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-700 outline-none"
        >
          {error}
        </div>
      )}
      <form onSubmit={submit} aria-busy={busy}>
        <fieldset disabled={busy} className="min-w-0 space-y-5">
          <label className="block">
            <span className="content-label">Username</span>
            <input
              name="username"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              minLength={3}
              maxLength={100}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Your username"
              className="content-input"
            />
          </label>
          <PasswordField
            value={password}
            onChange={setPassword}
            showRules={register}
            autoComplete={register ? "new-password" : "current-password"}
          />
          {register && (
            <>
              <PasswordField
                label="Confirm password"
                value={confirmation}
                onChange={setConfirmation}
              />
              {confirmation && confirmation !== password && (
                <p className="text-xs text-red-600">
                  Your passwords do not match.
                </p>
              )}
              <div className="space-y-5 border-t border-slate-100 pt-5">
                <h2 className="text-sm font-semibold text-slate-800">
                  Your researcher profile
                </h2>
                <p className="text-xs leading-5 text-slate-500">
                  Your profile helps reviewers understand the work you submit.
                </p>
                <ProfileFields value={profile} onChange={setProfile} />
              </div>
            </>
          )}
          <button
            type="submit"
            className="content-button content-button-primary min-h-11 w-full disabled:cursor-wait"
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : register ? (
              <UserPlus className="h-4 w-4" />
            ) : (
              <LogIn className="h-4 w-4" />
            )}
            {busy
              ? register
                ? "Creating account…"
                : "Signing in…"
              : register
                ? "Create account"
                : "Sign in"}
          </button>
        </fieldset>
      </form>
      {!admin && (
        <p className="mt-6 text-center text-xs text-slate-500">
          {register ? "Already have an account? " : "New here? "}
          <button
            type="button"
            disabled={busy}
            className="font-semibold text-amber-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-amber-600"
            onClick={() => {
              setRegister(!register);
              setPassword("");
              setConfirmation("");
              setError("");
            }}
          >
            {register ? "Sign in" : "Create an account"}
          </button>
        </p>
      )}
      {admin && (
        <p className="mt-6 rounded-lg bg-slate-50 px-3 py-2.5 text-xs leading-5 text-slate-500">
          Admins manage site content and reviews. Superadmins also manage
          accounts and permissions. Admin access is granted by a superadmin.
        </p>
      )}
    </>
  );
}

function LoginContent() {
  const params = useSearchParams();
  const admin = params.get("mode") === "admin";
  return (
    <LoginForm
      key={admin ? "admin" : "member"}
      admin={admin}
      next={params.get("next")}
      expired={params.get("expired") === "1"}
    />
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="flex h-20 items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 sm:px-10">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-600"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-lg font-bold">
            T
          </span>
          <span className="text-sm font-semibold">
            Time Series
            <span className="hidden pl-2 text-xs font-normal text-slate-400 sm:inline">
              Research benchmarks
            </span>
          </span>
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to site
        </Link>
      </header>
      <main className="mx-auto grid max-w-6xl items-start gap-8 px-4 py-8 sm:px-8 sm:py-14 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
        <section className="hidden rounded-3xl bg-[#111c2d] p-10 text-white lg:block">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-amber-300">
            <Activity className="h-5 w-5" />
          </div>
          <p className="mt-12 text-[10px] font-medium uppercase tracking-[.18em] text-amber-300">
            A shared place for time-series research
          </p>
          <h2 className="mt-5 text-4xl font-semibold leading-tight tracking-tight">
            Research worth
            <br />
            comparing.
          </h2>
          <p className="mt-5 text-sm leading-7 text-slate-400">
            Explore the benchmarks, contribute your work, and keep the evidence
            behind every result in view.
          </p>
          <div className="mt-10 space-y-5 border-t border-white/10 pt-8">
            {[
              "Explore tasks, datasets and research papers",
              "Submit datasets and models for review",
              "Track feedback from your personal workspace",
            ].map((text) => (
              <p
                key={text}
                className="flex gap-3 text-xs leading-6 text-slate-300"
              >
                <Check className="mt-1 h-4 w-4 shrink-0 text-amber-300" />
                {text}
              </p>
            ))}
          </div>
          <Link
            href="/leaderboard"
            className="mt-12 inline-flex items-center gap-2 text-xs font-semibold text-amber-300 hover:text-amber-200"
          >
            Explore the benchmarks
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </section>
        <section
          aria-label="Account access"
          className="mx-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9"
        >
          <Suspense
            fallback={
              <div
                role="status"
                className="flex min-h-80 items-center justify-center gap-3 text-sm text-slate-500"
              >
                <Loader2 className="h-5 w-5 animate-spin text-amber-600" />
                Loading sign in…
              </div>
            }
          >
            <LoginContent />
          </Suspense>
        </section>
      </main>
    </div>
  );
}
