"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * Landing hero (F16): a word's recall without review falls toward zero; the same word with
 * reviews just before forgetting is lifted back each time and decays more slowly after every
 * review. Illustrative exponential decay, like the brand motif in memory-curve.tsx. Time runs
 * left to right. Two clip rectangles reveal the curves at a constant speed in time, so the
 * review dots can pop exactly when the rescued curve reaches them.
 */
const W = 560;
const H = 220;
const PAD = { x: 10, top: 14, bottom: 18 };
const THRESHOLD = 0.7; // review when recall falls to 70%
const STABILITIES = [1, 2.4, 5.8, 14]; // days; the last segment has no review
const SAMPLES = 32;

const decayTime = (s: number) => s * Math.log(1 / THRESHOLD);
const lengths = STABILITIES.map((s, i) => (i < STABILITIES.length - 1 ? decayTime(s) : decayTime(s) * 0.9));
const TOTAL = lengths.reduce((a, b) => a + b, 0);

const x = (t: number) => PAD.x + (t / TOTAL) * (W - 2 * PAD.x);
const y = (r: number) => PAD.top + (1 - r) * (H - PAD.top - PAD.bottom);
const pt = (t: number, r: number) => `${x(t).toFixed(1)},${y(r).toFixed(1)}`;

function rescued() {
  let d = "";
  const reviews: number[] = [];
  let start = 0;
  STABILITIES.forEach((s, i) => {
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (lengths[i] * k) / SAMPLES;
      d += `${i === 0 && k === 0 ? "M" : "L"}${pt(start + t, Math.exp(-t / s))} `;
    }
    start += lengths[i];
    if (i < STABILITIES.length - 1) reviews.push(start);
  });
  return { d, reviews };
}

function forgotten() {
  let d = "";
  for (let k = 0; k <= SAMPLES * 3; k++) {
    const t = (TOTAL * k) / (SAMPLES * 3);
    d += `${k === 0 ? "M" : "L"}${pt(t, Math.exp(-t / STABILITIES[0]))} `;
  }
  return d;
}

const RESCUED = rescued();
const FORGOTTEN = forgotten();

const FORGET_S = 1.6; // seconds to reveal the curve without review
const RESCUE_AT = 2.1; // the rescued curve starts here …
const RESCUE_S = 3.6; // … and takes this long
const EASE_LINEAR = (v: number) => v; // constant speed: x is time

export function HeroCurve() {
  const still = useReducedMotion() ?? false;
  const reveal = (delay: number, duration: number) =>
    still
      ? { initial: { width: W }, animate: { width: W } }
      : {
          initial: { width: 0 },
          animate: { width: W },
          transition: { delay, duration, ease: EASE_LINEAR },
        };

  return (
    <figure className="flex flex-col gap-3">
      <div dir="ltr">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full"
          role="img"
          aria-label="دو منحنی یادآوری یک واژه. بدون مرور، یادآوری در چند روز به نزدیک صفر می‌رسد. با سه مرور به‌موقع، هر بار درست پیش از فراموشی دوباره بالا می‌رود و هر بار آهسته‌تر افت می‌کند."
        >
          <defs>
            <clipPath id="hero-forget">
              <motion.rect x={0} y={0} height={H} {...reveal(0.3, FORGET_S)} />
            </clipPath>
            <clipPath id="hero-rescue">
              <motion.rect x={0} y={0} height={H} {...reveal(RESCUE_AT, RESCUE_S)} />
            </clipPath>
          </defs>

          <line x1={PAD.x} x2={W - PAD.x} y1={y(0)} y2={y(0)} stroke="var(--line)" />
          <line
            x1={PAD.x}
            x2={W - PAD.x}
            y1={y(THRESHOLD)}
            y2={y(THRESHOLD)}
            stroke="var(--line)"
            strokeDasharray="3 5"
          />

          <path
            d={FORGOTTEN}
            clipPath="url(#hero-forget)"
            fill="none"
            stroke="var(--ink-muted)"
            strokeWidth={2}
            strokeDasharray="5 5"
            opacity={0.7}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={RESCUED.d}
            clipPath="url(#hero-rescue)"
            fill="none"
            stroke="var(--tile)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          {RESCUED.reviews.map((t) => (
            <motion.circle
              key={t}
              cx={x(t)}
              cy={y(THRESHOLD)}
              r={6}
              fill="var(--saffron)"
              stroke="var(--surface)"
              strokeWidth={2}
              initial={still ? false : { opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: RESCUE_AT + (t / TOTAL) * RESCUE_S, duration: 0.25 }}
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
            />
          ))}
        </svg>
      </div>
      <figcaption>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-caption text-ink-muted">
          <li className="flex items-center gap-2">
            <svg width="22" height="6" aria-hidden="true">
              <line x1="0" x2="22" y1="3" y2="3" stroke="var(--ink-muted)" strokeWidth="2" strokeDasharray="5 4" />
            </svg>
            بدون مرور
          </li>
          <li className="flex items-center gap-2">
            <svg width="22" height="6" aria-hidden="true">
              <line x1="0" x2="22" y1="3" y2="3" stroke="var(--tile)" strokeWidth="2.5" />
            </svg>
            با مرور به‌موقع
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-saffron" />
            یک مرور
          </li>
        </ul>
      </figcaption>
    </figure>
  );
}
