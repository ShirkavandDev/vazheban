"use client";

import { scaleLinear, scaleSymlog } from "d3-scale";
import { curveMonotoneX, line } from "d3-shape";
import { animate, useReducedMotion } from "motion/react";
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";

import { formatNumber, formatPercent } from "@/lib/fa";
import {
  axisMax,
  axisTicks,
  dayTickLabel,
  DUE_LINE,
  EBBINGHAUS,
  nearest,
  recallAt,
  STATE_LABEL,
  type CurvePoint,
} from "@/lib/memory";
import type { FieldPoint } from "@/lib/memory-api";

import { useWidth } from "./use-width";

const M = { top: 12, end: 14, bottom: 34, start: 40 }; // time runs left → right, not mirrored
const Y_TICKS = [0, 0.25, 0.5, 0.75, 0.9, 1];
const CURVE_SAMPLES = 48;
const HIT_RADIUS = 24;

type Props = {
  points: FieldPoint[]; // today's field: each dot's own curve starts at its last review
  curve: CurvePoint[];
  /** The card at the slider's day, from the API (state and recall); falls back to today's. */
  at: (point: FieldPoint) => FieldPoint;
  offset: number; // days ahead; dots glide there when it changes
  ebbinghaus: boolean;
  selectedId?: number;
  onSelect: (point: FieldPoint) => void;
};

/**
 * The Memory Field (F9): x = days since the last review (symlog, so today and next year both
 * fit), y = recall probability. Every card's decay curve is r(t / stability), read off the
 * library-sampled `curve`; its dot sits on that curve at "now + offset". Curves are one static
 * path. When the offset changes, React renders the dots at the new day once and the glide there
 * sets cx/cy directly each frame (no re-render per frame), so 500 dots stay smooth.
 */
export function FieldChart({ points, curve, at, offset, ebbinghaus, selectedId, onSelect }: Props) {
  const [box, width] = useWidth<HTMLDivElement>();
  const height = Math.round(Math.min(440, Math.max(280, width * 0.56)));
  const [hover, setHover] = useState(-1);

  const max = useMemo(() => axisMax(points.map((p) => p.days_since_review)), [points]);
  const x = useMemo(
    () => scaleSymlog().constant(1).domain([0, max]).range([M.start, width - M.end]),
    [max, width],
  );
  const y = useMemo(() => scaleLinear().domain([0, 1]).range([height - M.bottom, M.top]), [height]);
  const recall = useCallback(
    (p: FieldPoint, days: number) => recallAt(curve, days / Math.max(p.stability, 1e-3)),
    [curve],
  );

  // Drop x ticks that would crowd the previous label (narrow screens).
  const ticks = useMemo(() => {
    const kept: number[] = [];
    for (const t of axisTicks(max)) if (!kept.length || x(t) - x(kept[kept.length - 1]) >= 46) kept.push(t);
    return kept;
  }, [max, x]);

  const curvePath = useCallback(
    (p: FieldPoint) => {
      let d = "";
      for (let i = 0; i <= CURVE_SAMPLES; i++) {
        const px = M.start + ((width - M.end - M.start) * i) / CURVE_SAMPLES;
        d += `${i ? "L" : "M"}${px.toFixed(1)},${y(recall(p, x.invert(px))).toFixed(1)}`;
      }
      return d;
    },
    [width, x, y, recall],
  );

  // All decay curves in one path; they only change with the data or the size.
  const curves = useMemo(() => points.map(curvePath).join(""), [points, curvePath]);
  const curveOpacity = Math.min(0.22, 3 / Math.sqrt(Math.max(points.length, 1)));

  const ebbPath = useMemo(
    () => line<(typeof EBBINGHAUS)[number]>((d) => x(d.days), (d) => y(d.r)).curve(curveMonotoneX)(EBBINGHAUS) ?? "",
    [x, y],
  );

  const positionsAt = useCallback(
    (days: number) => {
      const xs = new Float64Array(points.length);
      const ys = new Float64Array(points.length);
      points.forEach((p, i) => {
        const t = p.days_since_review + days;
        xs[i] = x(Math.min(t, max));
        ys[i] = y(recall(p, t));
      });
      return { xs, ys };
    },
    [points, x, y, max, recall],
  );
  // Where the dots rest at this offset (also used for hit testing).
  const { xs, ys } = useMemo(() => positionsAt(offset), [positionsAt, offset]);

  const current = useMemo(() => points.map(at), [points, at]);
  // Due dots are drawn last so they sit on top.
  const order = useMemo(
    () => points.map((_, i) => i).sort((a, b) => Number(current[a].state === "due") - Number(current[b].state === "due")),
    [points, current],
  );

  // The glide: start from where the dots were (before paint), then move the circles directly.
  const dots = useRef<SVGGElement>(null);
  const drawnAt = useRef(offset);
  const reduceMotion = useReducedMotion();
  useLayoutEffect(() => {
    const from = drawnAt.current;
    const g = dots.current;
    if (reduceMotion || from === offset || !g) {
      drawnAt.current = offset;
      return;
    }
    const place = (days: number) => {
      drawnAt.current = days;
      const { xs, ys } = positionsAt(days);
      for (let k = 0; k < g.children.length; k++) {
        g.children[k].setAttribute("cx", xs[order[k]].toFixed(1));
        g.children[k].setAttribute("cy", ys[order[k]].toFixed(1));
      }
    };
    place(from);
    const controls = animate(from, offset, { duration: 0.5, ease: [0.2, 0, 0, 1], onUpdate: place });
    return () => controls.stop();
  }, [offset, positionsAt, order, reduceMotion]);

  const pick = (event: React.PointerEvent | React.MouseEvent, radius: number) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return nearest(xs, ys, event.clientX - rect.left, event.clientY - rect.top, radius);
  };

  const focus = hover >= 0 ? hover : points.findIndex((p) => p.card_id === selectedId);
  const dueCount = current.filter((p) => p.state === "due").length;

  return (
    <div ref={box} dir="ltr" className="relative w-full select-none">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`میدان حافظه: ${formatNumber(points.length)} واژه، ${formatNumber(dueCount)} واژه زیر ۹۰٪`}
        className="block touch-manipulation font-fa"
        onPointerMove={(e) => e.pointerType === "mouse" && setHover(pick(e, HIT_RADIUS))}
        onPointerLeave={() => setHover(-1)}
        onClick={(e) => {
          const i = pick(e, HIT_RADIUS + 8);
          if (i >= 0) onSelect(points[i]);
        }}
        style={{ cursor: hover >= 0 ? "pointer" : "default" }}
      >
        {/* Due zone: below the 90% line the scheduler wants a review. */}
        <rect
          x={M.start}
          y={y(DUE_LINE)}
          width={Math.max(0, width - M.start - M.end)}
          height={y(0) - y(DUE_LINE)}
          fill="var(--mf-due)"
          opacity={0.08}
        />
        <text x={width - M.end - 8} y={y(0) - 8} textAnchor="end" fontSize={12} fill="var(--saffron-ink)">
          زیر ۹۰٪: وقت مرور
        </text>

        <g fontSize={12} fill="var(--ink-muted)">
          {Y_TICKS.map((t) => (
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
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={M.top} y2={y(0)} stroke="var(--line)" strokeOpacity={0.5} />
              <text x={x(t)} y={height - M.bottom + 18} textAnchor="middle">
                {dayTickLabel(t)}
              </text>
            </g>
          ))}
        </g>

        <path d={curves} fill="none" stroke="var(--ink)" strokeOpacity={curveOpacity} />
        {focus >= 0 && (
          <path d={curvePath(points[focus])} fill="none" stroke={`var(--mf-${current[focus].state})`} strokeWidth={2} />
        )}

        {ebbinghaus && (
          <g>
            <path d={ebbPath} fill="none" stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="5 4" />
            {EBBINGHAUS.slice(1).map((d) => (
              <circle key={d.days} cx={x(d.days)} cy={y(d.r)} r={2.5} fill="var(--ink)" />
            ))}
            <text x={x(6)} y={y(0.25) + 18} textAnchor="middle" fontSize={12} fill="var(--ink)">
              ابینگهاوس، بدون مرور
            </text>
          </g>
        )}

        <Dots ref={dots} points={current} order={order} xs={xs} ys={ys} focus={focus} />
      </svg>

      {hover >= 0 && <Tooltip point={current[hover]} x={xs[hover]} y={ys[hover]} width={width} />}
    </div>
  );
}

const Dots = memo(function Dots({
  ref,
  points,
  order,
  xs,
  ys,
  focus,
}: {
  ref: React.Ref<SVGGElement>;
  points: FieldPoint[];
  order: number[];
  xs: Float64Array;
  ys: Float64Array;
  focus: number;
}) {
  return (
    <g ref={ref} data-layer="dots">
      {order.map((i) => {
        const due = points[i].state === "due";
        return (
          <circle
            key={points[i].card_id}
            cx={xs[i]}
            cy={ys[i]}
            r={i === focus ? 7 : 5}
            fill={`var(--mf-${points[i].state})`}
            // A ring separates overlapping dots; due dots get an ink outline (not colour alone).
            stroke={due ? "var(--ink)" : "var(--surface)"}
            strokeWidth={due ? 1.5 : 2}
          />
        );
      })}
    </g>
  );
});

function Tooltip({ point, x, y, width }: { point: FieldPoint; x: number; y: number; width: number }) {
  const flip = x > width - 180;
  return (
    <div
      className="pointer-events-none absolute start-0 top-0 z-10 rounded-control border border-line bg-surface px-3 py-2 text-caption shadow-card"
      style={{ transform: `translate(${flip ? x - 12 : x + 12}px, ${y - 12}px) translate(${flip ? "-100%" : "0"}, -100%)` }}
    >
      <div dir="rtl" className="flex flex-col whitespace-nowrap">
        <bdi lang="en" className="font-en text-body font-bold text-ink">
          {point.lemma}
        </bdi>
        <span className="text-ink-muted">
          {STATE_LABEL[point.state]} · یادآوری {formatPercent(point.retrievability)}
        </span>
      </div>
    </div>
  );
}
