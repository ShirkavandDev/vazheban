"use client";

import Link from "next/link";
import { useId } from "react";

import type { Theme } from "@/lib/api/client";
import { useMe, useUpdateMe, type MePatch } from "@/lib/auth";
import { formatNumber } from "@/lib/fa";
import { applyTheme } from "@/lib/theme";

const GOALS = [
  { value: 5, label: "آرام" },
  { value: 10, label: "معمول" },
  { value: 20, label: "جدی" },
];

const THEMES: { value: Theme; label: string }[] = [
  { value: "system", label: "هماهنگ با دستگاه" },
  { value: "light", label: "روشن" },
  { value: "dark", label: "تیره" },
];

const option =
  "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control border-2 border-line bg-surface px-4 py-2 " +
  "transition-colors duration-(--dur-press) hover:border-ink-muted has-checked:border-tile has-checked:bg-tile-soft " +
  "has-focus-visible:outline-2 has-focus-visible:outline-tile";

/** F13: daily goal, theme, audio autoplay. Each change saves at once. */
export function SettingsForm() {
  const { data: me } = useMe();
  const update = useUpdateMe();
  const autoplayId = useId();
  const soundId = useId();

  if (!me) return <div className="h-80 rounded-card border border-line bg-surface" aria-busy="true" aria-label="در حال بارگذاری" />;

  const save = (patch: MePatch) => update.mutate(patch);
  const goals = GOALS.some((g) => g.value === me.daily_goal)
    ? GOALS
    : [...GOALS, { value: me.daily_goal, label: "فعلی" }].sort((a, b) => a.value - b.value);

  return (
    <div className="flex flex-col gap-6">
      <Group title="هدف روزانه" hint="چند واژه‌ی نو در روز. مرور کارت‌های سررسیده جدا حساب می‌شود.">
        {goals.map((g) => (
          <label key={g.value} className={option}>
            <input
              type="radio"
              name="daily_goal"
              className="sr-only"
              checked={me.daily_goal === g.value}
              onChange={() => save({ daily_goal: g.value })}
            />
            <span className="font-semibold">{formatNumber(g.value)}</span>
            <span className="text-ink-muted">{g.label}</span>
          </label>
        ))}
      </Group>

      <Group title="پوسته">
        {THEMES.map((t) => (
          <label key={t.value} className={option}>
            <input
              type="radio"
              name="theme"
              className="sr-only"
              checked={me.theme === t.value}
              onChange={() => {
                applyTheme(t.value);
                save({ theme: t.value });
              }}
            />
            {t.label}
          </label>
        ))}
      </Group>

      <Switch
        id={autoplayId}
        label="پخش خودکار تلفظ"
        hint="با آمدن هر کارت در مرور، تلفظ واژه یک بار پخش می‌شود."
        checked={me.audio_autoplay}
        onChange={(on) => save({ audio_autoplay: on })}
      />
      <Switch
        id={soundId}
        label="صدای بازخورد در آزمون"
        hint="یک صدای کوتاه و آرام برای پاسخ درست یا نادرست."
        checked={me.sound_effects}
        onChange={(on) => save({ sound_effects: on })}
      />

      <p className="min-h-[1.8em] text-caption text-ink-muted" role="status">
        {update.isError ? "ذخیره نشد. اتصال را بررسی کنید و دوباره انتخاب کنید." : update.isSuccess ? "ذخیره شد." : ""}
      </p>
      <p className="text-caption text-ink-muted">
        حساب: <bdi>{me.username}</bdi> ·{" "}
        <Link href="/guide" className="text-tile underline">
          راهنمای واژه‌بان
        </Link>
      </p>
    </div>
  );
}

function Switch({
  id,
  label,
  hint,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <section className="flex items-center justify-between gap-4 rounded-card border border-line bg-surface p-5">
      <div>
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        <p id={`${id}-hint`} className="text-caption text-ink-muted">
          {hint}
        </p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={`${id}-hint`}
        onClick={() => onChange(!checked)}
        className="flex min-h-11 shrink-0 items-center"
      >
        <span className={`relative h-7 w-12 rounded-full transition-colors duration-(--dur-ui) ${checked ? "bg-tile" : "bg-line"}`}>
          <span
            className={`absolute top-1 size-5 rounded-full bg-surface shadow transition-[inset-inline-start] duration-(--dur-ui) ${
              checked ? "start-6" : "start-1"
            }`}
          />
        </span>
      </button>
    </section>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
      <legend className="float-start mb-1 font-semibold">{title}</legend>
      {hint && <p className="clear-both text-caption text-ink-muted">{hint}</p>}
      <div className="clear-both flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}
