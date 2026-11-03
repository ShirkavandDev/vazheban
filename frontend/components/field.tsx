"use client";

import { useId, useState } from "react";

import { EyeIcon, EyeOffIcon } from "./icons";

type FieldProps = React.ComponentProps<"input"> & {
  label: string;
  hint?: string;
  error?: string;
};

export const inputClass =
  "block w-full min-h-12 rounded-control border border-line bg-surface px-4 text-body text-ink " +
  "transition-colors duration-(--dur-press) placeholder:text-ink-muted " +
  "hover:border-ink-muted focus:border-tile focus:outline-2 focus:outline-offset-0 focus:outline-tile " +
  "aria-invalid:border-pomegranate disabled:opacity-50";

/** Labelled input with hint and error wired to aria-describedby. */
export function Field({ label, hint, error, id, className = "", ...props }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="font-medium">
        {label}
      </label>
      {props.type === "password" ? (
        <PasswordInput
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={className}
          {...props}
        />
      ) : (
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${inputClass} ${className}`}
          {...props}
        />
      )}
      {hint && (
        <p id={hintId} className="text-caption text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-caption text-pomegranate">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Password input with a show/hide toggle at the wrapper's inline-end. The input itself is LTR,
 * so its padding on that side is padding-inline-start (ps-12) in the input's own direction.
 */
function PasswordInput({ className = "", ...props }: React.ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={visible ? "text" : "password"} dir="ltr" className={`${inputClass} ps-12 ${className}`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "پنهان کردن رمز" : "نمایش رمز"}
        aria-pressed={visible}
        disabled={props.disabled}
        className="absolute inset-y-0 end-0 flex w-12 items-center justify-center rounded-control text-ink-muted hover:text-ink"
      >
        {visible ? <EyeOffIcon width={20} height={20} /> : <EyeIcon width={20} height={20} />}
      </button>
    </div>
  );
}
