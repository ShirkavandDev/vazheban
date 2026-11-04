"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { errorMessage } from "@/lib/api/errors";
import { formatNumber } from "@/lib/fa";
import { useBanks, useOverview, useSaveOnboarding, type Onboarding } from "@/lib/study-api";

import { Button } from "../button";
import { ErrorBox } from "../placement/stage";

type Bank = Onboarding["study_bank"];

const GOALS = [
  { value: 5, label: "آرام" },
  { value: 10, label: "معمول" },
  { value: 20, label: "جدی" },
] as const;

const option =
  "flex cursor-pointer gap-3 rounded-card border-2 border-line bg-surface p-4 transition-colors duration-(--dur-press) " +
  "hover:border-ink-muted has-checked:border-tile has-checked:bg-tile-soft has-focus-visible:outline-2 has-focus-visible:outline-tile";

/** F12, before the first session: where new words come from, and how many a day. */
export function OnboardingForm() {
  const banks = useBanks();
  const overview = useOverview();
  const save = useSaveOnboarding();
  const estimate = overview.data?.estimate_history.at(-1)?.estimate;

  const [bank, setBank] = useState<Bank | null>(null);
  const [level, setLevel] = useState(1);
  const [goal, setGoal] = useState(10);
  // With a placement result, "auto" is the sensible default; without one, the user picks.
  const chosen = bank ?? (estimate != null ? "auto" : null);

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const b504 = banks.data?.find((b) => b.slug === "504");
  const ngsl = banks.data?.find((b) => b.slug === "ngsl");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!chosen) return;
    save.mutate({
      study_bank: chosen,
      study_lesson: chosen === "ngsl" ? level : chosen === "504" ? 1 : undefined,
      daily_goal: goal,
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-8 py-2">
      <div>
        <h1 ref={heading} tabIndex={-1} className="text-h2 font-semibold outline-none">
          از کجا شروع کنیم؟
        </h1>
        <p className="mt-2 max-w-[60ch] text-ink-muted">
          دو انتخاب کوچک، و بعد اولین کارت‌ها. هر دو را بعداً هم می‌توانید عوض کنید.
        </p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lead font-semibold">واژه‌های نو از کجا بیایند؟</legend>

        <label className={option}>
          <input
            type="radio"
            name="bank"
            className="mt-2 size-4 shrink-0 accent-(--tile)"
            checked={chosen === "auto"}
            onChange={() => setBank("auto")}
          />
          <span>
            <span className="block font-semibold">خودکار، از روی آزمون تعیین سطح</span>
            <span className="block text-ink-muted">
              {estimate != null ? (
                <>
                  حدود {formatNumber(estimate)} واژه می‌دانید؛ از پرکاربردترین واژه‌هایی شروع
                  می‌کنیم که احتمالاً هنوز بلد نیستید.
                </>
              ) : (
                <>
                  هنوز آزمون نداده‌اید، پس از پرکاربردترین واژه‌ها شروع می‌کنیم.{" "}
                  <Link href="/placement" className="text-tile underline underline-offset-4">
                    اول آزمون می‌دهم
                  </Link>
                </>
              )}
            </span>
          </span>
        </label>

        <label className={option}>
          <input
            type="radio"
            name="bank"
            className="mt-2 size-4 shrink-0 accent-(--tile)"
            checked={chosen === "504"}
            onChange={() => setBank("504")}
          />
          <span>
            <span className="block font-semibold">
              {b504?.title_fa ?? (
                <>
                  <bdi>504</bdi> واژه‌ی ضروری
                </>
              )}
            </span>
            <span className="block text-ink-muted">
              {formatNumber(b504?.lessons.length ?? 42)} درس، هر درس{" "}
              {formatNumber(12)} واژه، به ترتیب درس‌ها.
            </span>
          </span>
        </label>

        <label className={option}>
          <input
            type="radio"
            name="bank"
            className="mt-2 size-4 shrink-0 accent-(--tile)"
            checked={chosen === "ngsl"}
            onChange={() => setBank("ngsl")}
          />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">
              {ngsl?.title_fa ?? (
                <>
                  واژه‌های پرکاربرد <bdi>NGSL</bdi>
                </>
              )}
            </span>
            <span className="block text-ink-muted">
              {formatNumber(ngsl?.word_count ?? 2655)} واژه‌ی پرکاربرد انگلیسی در{" "}
              {formatNumber(ngsl?.lessons.length ?? 7)} سطح. از کدام سطح؟
            </span>
          </span>
        </label>

        {chosen === "ngsl" && (
          <fieldset className="ms-7 flex flex-col gap-2">
            <legend className="sr-only">سطح شروع</legend>
            <div className="flex flex-wrap gap-2">
              {(ngsl?.lessons ?? []).map(({ lesson, word_count }) =>
                lesson == null ? null : (
                  <label
                    key={lesson}
                    className="flex min-h-11 cursor-pointer items-center rounded-full border border-line bg-surface px-4 transition-colors duration-(--dur-press) hover:border-ink-muted has-checked:border-tile has-checked:bg-tile has-checked:text-on-tile has-focus-visible:outline-2 has-focus-visible:outline-tile"
                    title={`${formatNumber(word_count)} واژه`}
                  >
                    <input
                      type="radio"
                      name="level"
                      className="sr-only"
                      checked={level === lesson}
                      onChange={() => setLevel(lesson)}
                    />
                    سطح {formatNumber(lesson)}
                  </label>
                ),
              )}
            </div>
            <p className="text-caption text-ink-muted">
              سطح ۱ پرکاربردترین واژه‌هاست؛ هر سطح کمی کم‌کاربردتر از قبلی.
            </p>
          </fieldset>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lead font-semibold">روزی چند واژه‌ی نو؟</legend>
        <div className="grid grid-cols-3 gap-3">
          {GOALS.map(({ value, label }) => (
            <label key={value} className={`${option} flex-col items-center gap-0 text-center`}>
              <input
                type="radio"
                name="goal"
                className="sr-only"
                checked={goal === value}
                onChange={() => setGoal(value)}
              />
              <span className="text-h3 font-semibold">{formatNumber(value)}</span>
              <span className="text-ink-muted">{label}</span>
            </label>
          ))}
        </div>
        <p className="text-caption text-ink-muted">
          مرور واژه‌های قبلی جدا از این عدد است و هر روز به اندازه‌ی لازم می‌آید.
        </p>
      </fieldset>

      <div className="flex flex-col gap-3">
        <div role="alert" aria-live="assertive" className="empty:hidden">
          {save.error && <ErrorBox>{errorMessage(save.error)}</ErrorBox>}
        </div>
        <Button
          type="submit"
          size="lg"
          disabled={!chosen || save.isPending}
          loading={save.isPending}
          className="w-full sm:w-auto sm:self-start"
        >
          شروع یادگیری
        </Button>
      </div>
    </form>
  );
}
