"use client";

import { scaleLinear, scaleUtc } from "d3-scale";
import { line } from "d3-shape";
import { useMemo } from "react";

import { formatJalali, formatNumber, formatPercent } from "@/lib/fa";
import { DUE_LINE } from "@/lib/memory";
import { useCardHistory, type CardHistory } from "@/lib/memory-api";

import { useWidth } from "./use-width";

const H = 190;
const M = { top: 14, end: 12, bottom: 28, start: 38 };
const RATING_COLOUR = ["", "var(--pomegranate)", "var(--saffron)", "var(--tile)", "var(--tile)"];
const RATING_NAME = ["", "دوباره", "سخت", "خوب", "آسان"];

/** «حافظه‌ی من» tab: recall between reviews as a sawtooth (F10). New cards have no history yet. */
export function MemoryTab({ cardId }: { cardId: number | null }) {
  if (cardId === null) {
    return <p className="text-ink-muted">این واژه تازه است؛ بعد از اولین پاسخ، نمودار حافظه‌اش اینجا می‌آید.</p>;
  }
  return <History cardId={cardId} />;
}

function History({ cardId }: { cardId: number }) {
  const { data, isPending, isError, refetch } = useCardHistory(cardId);
  if (isPending) return <div className="h-[190px] rounded-control bg-line/40" aria-busy="true" aria-label="در حال بارگذاری نمودار" />;
  if (isError)
    return (
      <p className="text-ink-muted">
        نمودار بارگذاری نشد.{" "}
        <button type="button" onClick={() => void refetch()} className="min-h-11 text-tile underline">
          دوباره
        </button>
      </p>
    );
  return <HistoryChart history={data} />;
}

export function HistoryChart({ history }: { history: CardHistory }) {
  const [box, width] = useWidth<HTMLDivElement>(480);
  const { points, reviews } = history;
  const now = Date.parse(history.now);

  const chart = useMemo(() => {
    const times = points.map((p) => Date.parse(p.at));
    const first = Math.min(...times, now);
    const last = Math.max(...times, now);
    const x = scaleUtc().domain([first, last]).range([M.start, width - M.end]);
    const y = scaleLinear().domain([0, 1]).range([H - M.bottom, M.top]);
    const path = line<number>((i) => x(times[i]), (i) => y(points[i].r));
    const split = times.findLastIndex((t) => t <= now);
    const past = points.map((_, i) => i).slice(0, split + 1);
    const future = points.map((_, i) => i).slice(Math.max(split, 0));
    return { x, y, past: path(past) ?? "", future: split < points.length - 1 ? (path(future) ?? "") : "" };
  }, [points, now, width]);

  const { x, y } = chart;
  const lowest = Math.min(...points.map((p) => p.r));
  const summary = `${formatNumber(reviews.length)} مرور؛ پایین‌ترین یادآوری بین مرورها ${formatPercent(lowest)}. مرور بعدی ${formatJalali(history.due)}.`;

  return (
    <figure className="flex flex-col gap-3">
      <div ref={box} dir="ltr" className="w-full">
        <svg width={width} height={H} role="img" aria-label={summary} className="block font-fa">
          <rect x={M.start} y={y(DUE_LINE)} width={Math.max(0, width - M.start - M.end)} height={y(0) - y(DUE_LINE)} fill="var(--mf-due)" opacity={0.08} />
          <g fontSize={12} fill="var(--ink-muted)">
            {[0, 0.5, DUE_LINE, 1].map((t) => (
              <g key={t}>
                <line
                  x1={M.start}
                  x2={width - M.end}
                  y1={y(t)}
                  y2={y(t)}
                  stroke={t === DUE_LINE ? "var(--mf-due)" : "var(--line)"}
                  strokeDasharray={t === DUE_LINE ? "4 4" : undefined}
                />
                <text x={M.start - 6} y={y(t)} dy="0.35em" textAnchor="end">
                  {formatPercent(t)}
                </text>
              </g>
            ))}
            {x.ticks(width < 420 ? 3 : 5).map((t) => (
              <text key={+t} x={x(t)} y={H - 8} textAnchor="middle">
                {formatJalali(t, { month: "short", day: "numeric" })}
              </text>
            ))}
          </g>

          <line x1={x(now)} x2={x(now)} y1={M.top} y2={y(0)} stroke="var(--ink-muted)" strokeDasharray="2 3" />
          <text x={x(now)} y={M.top - 2} textAnchor="middle" fontSize={11} fill="var(--ink-muted)">
            امروز
          </text>

          <path d={chart.past} fill="none" stroke="var(--tile)" strokeWidth={2} strokeLinejoin="round" />
          {chart.future && <path d={chart.future} fill="none" stroke="var(--tile)" strokeWidth={2} strokeDasharray="4 4" />}

          {reviews.map((r, i) => (
            <circle key={i} cx={x(Date.parse(r.at))} cy={y(1)} r={4.5} fill={RATING_COLOUR[r.rating]} stroke="var(--surface)" strokeWidth={2}>
              <title>{`${RATING_NAME[r.rating]}، ${formatJalali(r.at)}`}</title>
            </circle>
          ))}
        </svg>
      </div>
      <figcaption className="text-caption text-ink-muted">
        {summary} هر دندانه یک مرور است: بعد از هر مرور، حافظه کندتر افت می‌کند. خط‌چین پیش‌بینی است.
      </figcaption>
      <ul className="flex flex-wrap gap-x-4 text-caption text-ink-muted" aria-label="رنگ پاسخ‌ها">
        {[1, 2, 3].map((r) => (
          <li key={r} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: RATING_COLOUR[r] }} />
            {r === 3 ? "خوب / آسان" : RATING_NAME[r]}
          </li>
        ))}
      </ul>
    </figure>
  );
}
