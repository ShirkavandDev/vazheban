"use client";

import { useMemo, useState } from "react";

import { activityLevel, buildHeatmap, LEVEL_RANGES, WEEKDAY_LABELS, type HeatCell } from "@/lib/dashboard";
import { formatDay, formatNumber, tehranToday } from "@/lib/fa";

import { useWidth } from "../memory/use-width";

const CELL = 12;
const GAP = 3;
const STEP = CELL + GAP;
const LABEL_W = 18; // weekday letters
const TOP = 20; // month names
const MAX_WEEKS = 53;

// One hue (فیروزه‌ای), lighter → darker; level 0 is an empty outlined day.
const FILL = [
  "transparent",
  "color-mix(in oklab, var(--tile) 28%, var(--surface))",
  "color-mix(in oklab, var(--tile) 52%, var(--surface))",
  "color-mix(in oklab, var(--tile) 76%, var(--surface))",
  "var(--tile)",
];

const describe = (c: HeatCell) =>
  `${formatDay(c.day, { weekday: "long", day: "numeric", month: "long" })}: ${
    c.count ? `${formatNumber(c.count)} مرور` : "بدون مرور"
  }`;

/** F11 heatmap: reviews per Tehran day on Jalali weeks (Saturday first), as many weeks as fit. */
export function StreakHeatmap({
  activity,
  streak,
}: {
  activity: { date: string; count: number }[];
  streak: number;
}) {
  const [box, width] = useWidth<HTMLDivElement>(600);
  const weeks = Math.max(8, Math.min(MAX_WEEKS, Math.floor((width - LABEL_W) / STEP)));
  const today = tehranToday();
  const { cells, months } = useMemo(() => buildHeatmap(activity, today, weeks), [activity, today, weeks]);
  const [hover, setHover] = useState<HeatCell | null>(null);

  const shown = cells.filter((c) => !c.future);
  const activeDays = shown.filter((c) => c.count > 0).length;
  const summary = `در ${formatNumber(weeks)} هفته‌ی گذشته ${formatNumber(activeDays)} روز مرور کرده‌اید؛ ${
    streak > 0 ? `${formatNumber(streak)} روز پیاپی تا امروز` : "امروز هنوز مروری نکرده‌اید"
  }.`;
  const svgWidth = LABEL_W + weeks * STEP;
  const height = TOP + 7 * STEP;

  return (
    <figure className="flex flex-col gap-3">
      {/* Readout above the chart: the hovered day, else the summary. */}
      <p className="min-h-[1.8em] text-caption text-ink-muted" aria-live="polite">
        {hover ? describe(hover) : summary}
      </p>
      <div ref={box} dir="ltr" className="w-full">
        <svg
          width={svgWidth}
          height={height}
          role="img"
          aria-label={summary}
          className="block font-fa"
          onPointerLeave={() => setHover(null)}
        >
          <g fontSize={12} fill="var(--ink-muted)">
            {months.map((m) => (
              <text key={m.day} x={LABEL_W + m.col * STEP} y={13}>
                {formatDay(m.day, { month: "long" })}
              </text>
            ))}
            {[0, 2, 4, 6].map((row) => (
              <text key={row} x={LABEL_W - 6} y={TOP + row * STEP + CELL / 2} dy="0.35em" textAnchor="end">
                {WEEKDAY_LABELS[row]}
              </text>
            ))}
          </g>
          {shown.map((c) => {
            const level = activityLevel(c.count);
            const isToday = c.day === today;
            return (
              <rect
                key={c.day}
                x={LABEL_W + c.col * STEP}
                y={TOP + c.row * STEP}
                width={CELL}
                height={CELL}
                rx={3}
                fill={FILL[level]}
                stroke={isToday ? "var(--ink)" : level === 0 ? "var(--line)" : "none"}
                strokeWidth={isToday ? 1.5 : 1}
                onPointerEnter={() => setHover(c)}
              />
            );
          })}
        </svg>
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-ink-muted">
        <span>کمتر</span>
        <span className="flex gap-[3px]" aria-hidden="true">
          {FILL.map((fill, level) => (
            <span
              key={level}
              title={LEVEL_RANGES[level]}
              className="size-3 rounded-[3px]"
              style={{ background: fill, border: level === 0 ? "1px solid var(--line)" : undefined }}
            />
          ))}
        </span>
        <span>بیشتر</span>
        <span className="sr-only">
          رنگ‌ها، از کم‌رنگ به پررنگ: {LEVEL_RANGES.slice(1).join("، ")} مرور در روز.
        </span>
      </figcaption>
    </figure>
  );
}
