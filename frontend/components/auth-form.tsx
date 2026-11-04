"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { errorMessage } from "@/lib/api/errors";
import { useLogin, useRegister, type Credentials } from "@/lib/auth";
import { normalisePersianInput } from "@/lib/fa";
import { readGuestPlacement } from "@/lib/placement-api";

import { Button } from "./button";
import { Field } from "./field";

type Mode = "login" | "signup";
type Errors = Partial<Record<keyof Credentials, string>>;

// Mirrors the backend's RegisterIn rules so most mistakes are caught before the request.
const USERNAME = /^[A-Za-z0-9_.-]+$/;

function validate({ username, password }: Credentials, mode: Mode): Errors {
  const errors: Errors = {};
  if (!username) errors.username = "نام کاربری را وارد کنید.";
  else if (mode === "signup" && !USERNAME.test(username))
    errors.username = "فقط حروف انگلیسی، رقم و نشانه‌های . _ - مجاز است.";
  else if (mode === "signup" && (username.length < 3 || username.length > 32))
    errors.username = "نام کاربری باید ۳ تا ۳۲ نویسه باشد.";

  if (!password) errors.password = "رمز عبور را وارد کنید.";
  else if (mode === "signup" && password.length < 8)
    errors.password = "رمز عبور باید دست‌کم ۸ نویسه باشد.";
  return errors;
}

const copy = {
  login: {
    title: "ورود",
    submit: "ورود",
    switchText: "حساب ندارید؟",
    switchLink: "ساخت حساب",
    switchHref: "/signup",
  },
  signup: {
    title: "ساخت حساب",
    submit: "ساخت حساب",
    switchText: "حساب دارید؟",
    switchLink: "ورود",
    switchHref: "/login",
  },
} as const;

const noSubscribe = () => () => {};
const hasGuestResult = () => readGuestPlacement() !== null;

export function AuthForm({ mode }: { mode: Mode }) {
  const login = useLogin();
  const register = useRegister();
  const mutation = mode === "login" ? login : register;
  const [errors, setErrors] = useState<Errors>({});
  const text = copy[mode];
  // A finished guest exam waits in localStorage; signing in claims it (lib/auth.ts).
  const guestResult = useSyncExternalStore(noSubscribe, hasGuestResult, () => false);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values: Credentials = {
      // Persian digits typed on a Persian keyboard become ASCII; passwords are never touched.
      username: normalisePersianInput(String(form.get("username") ?? "")).trim(),
      password: String(form.get("password") ?? ""),
    };
    const found = validate(values, mode);
    setErrors(found);
    if (Object.keys(found).length === 0) mutation.mutate(values);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <h1 className="text-h2 font-semibold">{text.title}</h1>
      {guestResult && (
        <p className="rounded-control border border-tile/40 bg-tile-soft px-4 py-3">
          نتیجه‌ی آزمون تعیین سطح شما پس از {mode === "signup" ? "ساخت حساب" : "ورود"} در حسابتان
          ذخیره می‌شود.
        </p>
      )}

      <Field
        label="نام کاربری"
        name="username"
        dir="ltr"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        hint={mode === "signup" ? "حروف انگلیسی، رقم و . _ - (۳ تا ۳۲ نویسه)" : undefined}
        error={errors.username}
      />
      <Field
        label="رمز عبور"
        name="password"
        type="password"
        autoComplete={mode === "login" ? "current-password" : "new-password"}
        hint={mode === "signup" ? "دست‌کم ۸ نویسه" : undefined}
        error={errors.password}
      />

      <div role="alert" aria-live="assertive" className="empty:hidden">
        {mutation.isError && (
          <p className="rounded-control border border-pomegranate/40 bg-pomegranate/10 px-4 py-3 text-pomegranate">
            {errorMessage(mutation.error)}
          </p>
        )}
      </div>

      <Button type="submit" size="lg" loading={mutation.isPending} disabled={mutation.isPending} className="w-full">
        {text.submit}
      </Button>

      <p className="text-ink-muted">
        {text.switchText}{" "}
        <Link
          href={text.switchHref}
          className="font-medium text-tile underline-offset-4 hover:underline"
        >
          {text.switchLink}
        </Link>
      </p>
      {!guestResult && (
        <p className="text-ink-muted">
          سطحتان را نمی‌دانید؟{" "}
          <Link href="/placement" className="font-medium text-tile underline-offset-4 hover:underline">
            آزمون تعیین سطح، بدون حساب
          </Link>
        </p>
      )}
    </form>
  );
}
