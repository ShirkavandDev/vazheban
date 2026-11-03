"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { buttonClass } from "@/components/button";
import { MemoryCurve } from "@/components/memory-curve";
import type { Schemas } from "@/lib/api/client";
import { claimedPlacementKey, useMe } from "@/lib/auth";
import { formatJalali, formatNumber } from "@/lib/fa";
import { LEVEL_LABEL } from "@/lib/placement";

export default function TodayPage() {
  const { data: me } = useMe();
  // Set by sign-up/login when it claimed a guest's exam (F2); never fetched.
  const { data: claimed } = useQuery<Schemas["PlacementResult"] | null>({
    queryKey: claimedPlacementKey,
    queryFn: () => null,
    staleTime: Infinity,
  });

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
      {claimed && (
        <p role="status" className="rounded-card border border-tile/40 bg-tile-soft px-4 py-3">
          نتیجه‌ی آزمون تعیین سطح در حساب شما ذخیره شد: حدود {formatNumber(claimed.estimate)} واژه،
          سطح {LEVEL_LABEL[claimed.level]}
          {claimed.cards_added > 0 &&
            `؛ ${formatNumber(claimed.cards_added)} واژه‌ی آشنا به واژه‌های شما اضافه شد`}
          .
        </p>
      )}
      <div className="rounded-card border border-line bg-surface p-6">
        <h2 className="text-lead font-bold">برنامه‌ی امروز</h2>
        <p className="mt-2 max-w-[60ch] text-ink-muted">
          کارت‌های سررسیده و واژه‌های نوِ امروز در «مرور» منتظرند. اگر هنوز آزمون تعیین سطح
          نداده‌اید، اول آن را بدهید تا واژه‌هایی را که از قبل می‌دانید کنار بگذاریم.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/study" className={buttonClass("primary", "md")}>
            {me && !me.onboarded ? "انتخاب واژه‌ها و شروع" : "شروع مرور"}
          </Link>
          <Link href="/placement" className={buttonClass("secondary", "md")}>
            آزمون تعیین سطح
          </Link>
        </div>
        <MemoryCurve
          className="mt-6 h-auto w-full"
          label="منحنی فراموشی: هر مرور، درست پیش از فراموشی، یادآوری را دوباره بالا می‌برد."
        />
      </div>
    </section>
  );
}
