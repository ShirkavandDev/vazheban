"use client";

import { MemoryCurve } from "@/components/memory-curve";
import { useMe } from "@/lib/auth";
import { formatJalali } from "@/lib/fa";

export default function TodayPage() {
  const { data: me } = useMe();

  return (
    <section className="flex flex-col gap-6">
      <div>
        {/* Only rendered client-side (me comes from the API), so the date is the viewer's today. */}
        <p className="min-h-[1.9em] text-ink-muted">
          {me && formatJalali(new Date(), { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="text-h2 font-bold">
          {me ? (
            <>
              سلام، <bdi>{me.username}</bdi>
            </>
          ) : (
            "سلام"
          )}
        </h1>
      </div>
      <div className="rounded-card border border-line bg-surface p-6">
        <h2 className="text-lead font-bold">برنامه‌ی امروز</h2>
        <p className="mt-2 max-w-[60ch] text-ink-muted">
          به‌زودی اینجا می‌بینید امروز چند واژه برای مرور دارید. اول یک آزمون کوتاه تعیین سطح
          می‌دهید تا واژه‌هایی را که از قبل می‌دانید کنار بگذاریم.
        </p>
        <MemoryCurve
          className="mt-6 h-auto w-full"
          label="منحنی فراموشی: هر مرور، درست پیش از فراموشی، یادآوری را دوباره بالا می‌برد."
        />
      </div>
    </section>
  );
}
