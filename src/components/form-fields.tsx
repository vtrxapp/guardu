"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { AlertCircle, ChevronDown, Eye, EyeOff } from "lucide-react";

// The app's standard form fields: a label above, the control, and the
// problem with it underneath. "tone" is the control's own colour - stone
// for a field on a white card, white for one on a stone page.
type Tone = "stone" | "white";
type Shared = { label: string; error?: string | null; hint?: string; tone?: Tone };

const control = (tone: Tone, error?: string | null) =>
  `h-13 w-full rounded-[18px] px-4 text-base outline-none placeholder:text-navy/45 focus:ring-2 focus:ring-navy ${
    tone === "stone" ? "bg-well" : "bg-card"
  } ${error ? "ring-2 ring-danger" : ""}`;

function Field({ id, label, error, hint, children }: Shared & { id: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-note`} role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-note`} className="text-sm text-navy/65">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

const described = (id: string, error?: string | null, hint?: string) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error || hint ? `${id}-note` : undefined,
});

export function TextField({ label, error, hint, tone = "stone", ...input }: Shared & ComponentProps<"input">) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <input {...described(id, error, hint)} {...input} className={control(tone, error)} />
    </Field>
  );
}

export function PasswordField({
  label,
  error,
  hint,
  tone = "stone",
  ...input
}: Shared & Omit<ComponentProps<"input">, "type">) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className="relative">
        <input
          {...described(id, error, hint)}
          {...input}
          type={shown ? "text" : "password"}
          className={`${control(tone, error)} pr-13`}
        />
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-13 items-center justify-center rounded-[18px] text-navy/65"
        >
          {shown ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>
    </Field>
  );
}

export function SelectField({ label, error, hint, tone = "stone", children, ...select }: Shared & ComponentProps<"select">) {
  const id = useId();
  return (
    <Field id={id} label={label} error={error} hint={hint}>
      <div className="relative">
        <select {...described(id, error, hint)} {...select} className={`${control(tone, error)} appearance-none truncate pr-11`}>
          {children}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 text-navy/65"
          aria-hidden="true"
        />
      </div>
    </Field>
  );
}

// What went wrong with the form as a whole.
export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="flex animate-[banner-in_0.25s_ease-out] items-start gap-2 rounded-[18px] bg-danger/10 px-4 py-3 text-[15px] font-medium text-alert-ink"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}
