"use client";

import { scaleLinear, scaleUtc } from "d3-scale";
import { area, line } from "d3-shape";
import { useMemo, useState } from "react";

import { formatDay, formatNumber } from "@/lib/fa";

import { useWidth } from "../memory/use-width";

const H = 170;
const M = { top: 12, end: 12, bottom: 28, start: 46 };

type Point = { date: string; size: number };

const at = (p: Point) => Date.parse(`${p.date}T00:00:00Z`);

/** F11: estimated vocabulary size over time (latest placement estimate + words learned since). */
export function VocabTrend({ points }: { points: Point[] }) {
  const [box, width] = useWidth<HTMLDivElement>(560);
  const [hover, setHover] = useState<Point | null>(null);

  const chart = useMemo(() => {
    const times = points.map(at);
    const sizes = points.map((p) => p.size);
    const x = scaleUtc()
      .domain([Math.min(...times), Math.max(...times, Math.min(...times) + 86_400_000)])
      .range([M.start, width - M.end]);
    const lo = Math.min(...sizes);
    const hi = Math.max(...sizes);
    const pad = Math.max(5, (hi - lo) * 0.15);
    const y = scaleLinear()
      .domain([Math.max(0, lo - pad), hi + pad])
      .nice(4)
      .range([H - M.bottom, M.top]);
    const path = line<Point>((p) => x(at(p)), (p) => y(p.size))(points) ?? "";
    const fill = area<Point>((p) => x(at(p)), y.range()[0], (p) => y(p.size))(points) ?? "";
    return { x, y, path, fill };
  }, [points, width]);

  const { x, y } = chart;
  const last = points.at(-1)!;
  const first = points[0];
  const shown = hover ?? last;
  const label = `اندازه‌ی تخمینی واژگان از ${formatDay(first.date)} تا امروز: از ${formatNumber(first.size)} به ${formatNumber(last.size)} واژه.`;

  const onMove = (event: React.PointerEvent<SVGRectElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const t = +x.invert(event.clientX - box.left + M.start);
    let best = points[0];
    for (const p of points) if (Math.abs(at(p) - t) < Math.abs(at(best) - t)) best = p;
    setHover(best);
  };

  return (
    <figure className="flex flex-col gap-2">
      <p className="text-caption text-ink-muted" aria-live="polite">
        {hover ? formatDay(hover.date, { day: "numeric", month: "long", year: "numeric" }) : "امروز"}:{" "}
        <span className="font-medium text-ink">{formatNumber(shown.size)}</span> واژه
      </p>
      <div ref={box} dir="ltr" className="w-full">
        <svg width={width} height={H} role="img" aria-label={label} className="block font-fa">
          <g fontSize={12} fill="var(--ink-muted)">
            {y.ticks(4).map((t) => (
              <g key={t}>
                <line x1={M.start} x2={width - M.end} y1={y(t)} y2={y(t)} stroke="var(--line)" />
                <text x={M.start - 6} y={y(t)} dy="0.35em" textAnchor="end">
                  {formatNumber(t)}
                </text>
              </g>
            ))}
            {x.ticks(width < 420 ? 3 : 5).map((t) => (
              <text key={+t} x={x(t)} y={H - 8} textAnchor="middle">
                {formatDay(t.toISOString().slice(0, 10), { day: "numeric", month: "short" })}
              </text>
            ))}
          </g>
          <path d={chart.fill} fill="var(--tile)" opacity={0.08} />
          <path d={chart.path} fill="none" stroke="var(--tile)" strokeWidth={2} strokeLinejoin="round" />
          {hover && (
            <line
              x1={x(at(hover))}
              x2={x(at(hover))}
              y1={M.top}
              y2={y.range()[0]}
              stroke="var(--ink-muted)"
              strokeDasharray="2 3"
            />
          )}
          <circle
            cx={x(at(shown))}
            cy={y(shown.size)}
            r={4.5}
            fill="var(--tile)"
            stroke="var(--surface)"
            strokeWidth={2}
          />
          <rect
            x={M.start}
            y={M.top}
            width={Math.max(0, width - M.start - M.end)}
            height={H - M.top - M.bottom}
            fill="transparent"
            onPointerMove={onMove}
            onPointerLeave={() => setHover(null)}
          />
        </svg>
      </div>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}
