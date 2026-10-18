"use client";

import React from "react";
// No Linkedin/Github icons: this lucide version dropped brand icons.
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  GraduationCap,
  IdCard,
  Link2,
  Check,
} from "lucide-react";

/** Mirrors `_assert_strong_password` in backend/app/schemas/schemas.py. The
 *  server is what enforces this; these are here so the rules are visible while
 *  typing instead of arriving as a 422. */
export const PASSWORD_RULES: { label: string; ok: (pw: string) => boolean }[] =
  [
    { label: "At least 12 characters", ok: (pw) => pw.length >= 12 },
    { label: "A lowercase letter", ok: (pw) => /[a-z]/.test(pw) },
    { label: "An uppercase letter", ok: (pw) => /[A-Z]/.test(pw) },
    { label: "A digit", ok: (pw) => /\d/.test(pw) },
    { label: "A symbol", ok: (pw) => /[^A-Za-z0-9]/.test(pw) },
  ];

export const passwordIsStrong = (pw: string) =>
  PASSWORD_RULES.every((r) => r.ok(pw));

export interface ProfileDraft {
  full_name: string;
  email: string;
  education: string;
  phone: string;
  linkedin_url: string;
  github_url: string;
}

export const emptyProfile: ProfileDraft = {
  full_name: "",
  email: "",
  education: "",
  phone: "",
  linkedin_url: "",
  github_url: "",
};

/** Trimmed, with untouched optional fields dropped so the API stores NULL. */
export const profilePayload = (p: ProfileDraft) => ({
  full_name: p.full_name.trim(),
  email: p.email.trim(),
  education: p.education.trim(),
  phone: p.phone.trim() || undefined,
  linkedin_url: p.linkedin_url.trim() || undefined,
  github_url: p.github_url.trim() || undefined,
});

const INPUT =
  "w-full bg-slate-50/80 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-900 " +
  "placeholder-slate-400 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10 transition-all";

const LABEL = "content-label";

function Field({
  label,
  icon: Icon,
  optional,
  children,
}: {
  label: string;
  icon: React.ElementType;
  optional?: boolean;
  children: React.ReactNode;
}) {
  const id = React.useId();
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
        {optional && (
          <span className="ml-1.5 normal-case font-medium text-slate-400">
            (optional)
          </span>
        )}
      </label>
      <div className="relative">
        <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
        {React.Children.map(children, (child) =>
          React.isValidElement<{ id?: string }>(child) && child.type === "input"
            ? React.cloneElement(child, { id })
            : child,
        )}
      </div>
    </div>
  );
}

/** Password input with a show/hide toggle and the live rule checklist. */
export function PasswordField({
  label = "Password",
  value,
  onChange,
  showRules = false,
  autoComplete = "new-password",
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  showRules?: boolean;
  autoComplete?: string;
}) {
  const [visible, setVisible] = React.useState(false);
  const id = React.useId();
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <div className="relative">
        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
        <input
          id={id}
          type={visible ? "text" : "password"}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          placeholder="••••••••••••"
          className={`${INPUT} pr-10`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
        >
          {visible ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>

      {showRules && (
        <ul
          className="mt-2 grid gap-x-3 gap-y-1 sm:grid-cols-2"
          aria-label="Password requirements"
        >
          {PASSWORD_RULES.map((rule) => {
            const ok = rule.ok(value);
            return (
              <li
                key={rule.label}
                className={`flex items-center gap-1.5 text-[11px] font-medium ${ok ? "text-emerald-600" : "text-slate-400"}`}
              >
                <Check
                  className={`h-3 w-3 shrink-0 ${ok ? "opacity-100" : "opacity-30"}`}
                />
                {rule.label}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Name, contact details and qualifications. Used by signup and by the admin
 *  panel's create-user form, so both collect exactly what the API requires. */
export function ProfileFields({
  value,
  onChange,
}: {
  value: ProfileDraft;
  onChange: (next: ProfileDraft) => void;
}) {
  const set =
    (key: keyof ProfileDraft) => (e: React.ChangeEvent<HTMLInputElement>) =>
      onChange({ ...value, [key]: e.target.value });

  return (
    <>
      <Field label="Full Name" icon={IdCard}>
        <input
          type="text"
          required
          value={value.full_name}
          onChange={set("full_name")}
          autoComplete="name"
          placeholder="Ada Lovelace"
          className={INPUT}
        />
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Email" icon={Mail}>
          <input
            type="email"
            required
            value={value.email}
            onChange={set("email")}
            autoComplete="email"
            placeholder="you@university.edu"
            className={INPUT}
          />
        </Field>
        <Field label="Phone" icon={Phone} optional>
          <input
            type="tel"
            value={value.phone}
            onChange={set("phone")}
            autoComplete="tel"
            placeholder="+91 98765 43210"
            className={INPUT}
          />
        </Field>
      </div>

      <Field label="Educational Qualification" icon={GraduationCap}>
        <input
          type="text"
          required
          list="education-suggestions"
          value={value.education}
          onChange={set("education")}
          placeholder="M.Tech, Data Science"
          className={INPUT}
        />
        {/* A datalist suggests without constraining — degrees vary too much to enumerate. */}
        <datalist id="education-suggestions">
          {[
            "High School",
            "B.Sc",
            "B.Tech / B.E.",
            "M.Sc",
            "M.Tech / M.E.",
            "MBA",
            "PhD",
            "Post-doctorate",
          ].map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="LinkedIn" icon={Link2} optional>
          <input
            type="url"
            value={value.linkedin_url}
            onChange={set("linkedin_url")}
            placeholder="https://linkedin.com/in/..."
            className={INPUT}
          />
        </Field>
        <Field label="GitHub" icon={Link2} optional>
          <input
            type="url"
            value={value.github_url}
            onChange={set("github_url")}
            placeholder="https://github.com/..."
            className={INPUT}
          />
        </Field>
      </div>
    </>
  );
}
