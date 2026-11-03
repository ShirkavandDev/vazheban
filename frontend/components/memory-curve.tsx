/**
 * The brand motif: recall decays, a review just before forgetting lifts it back, and each
 * review makes the next decay slower. Illustrative (exponential decay); the real curves come
 * from the API in S7. Time runs left to right, not mirrored for RTL.
 */
const W = 480;
const H = 160;
const PAD = 14;
const THRESHOLD = 0.7; // review when recall falls to 70%
const R_MIN = 0.55;
const STABILITIES = [1, 2.4, 5.8, 14]; // days; the last segment has no review
const SAMPLES = 24;

const decayTime = (s: number) => s * Math.log(1 / THRESHOLD);
const segments = STABILITIES.map((s, i) => ({
  s,
  length: i < STABILITIES.length - 1 ? decayTime(s) : decayTime(s) * 0.8,
}));
const total = segments.reduce((sum, seg) => sum + seg.length, 0);

const x = (t: number) => PAD + (t / total) * (W - 2 * PAD);
const y = (r: number) => PAD + ((1 - r) / (1 - R_MIN)) * (H - 2 * PAD);

function build() {
  let d = "";
  const reviews: [number, number][] = [];
  let start = 0;
  segments.forEach((seg, i) => {
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (seg.length * k) / SAMPLES;
      const point = `${x(start + t).toFixed(1)},${y(Math.exp(-t / seg.s)).toFixed(1)}`;
      d += k === 0 ? `${i === 0 ? "M" : "L"}${point}` : ` L${point}`;
    }
    start += seg.length;
    if (i < segments.length - 1) reviews.push([x(start), y(THRESHOLD)]);
  });
  return { d, reviews };
}

const { d: CURVE, reviews: REVIEWS } = build();

export function MemoryCurve({ className = "", label }: { className?: string; label?: string }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      preserveAspectRatio="xMidYMid meet"
    >
      <line
        x1={PAD}
        x2={W - PAD}
        y1={y(THRESHOLD)}
        y2={y(THRESHOLD)}
        stroke="var(--line)"
        strokeWidth={1}
        strokeDasharray="3 5"
      />
      <path
        d={CURVE}
        fill="none"
        stroke="var(--tile)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {REVIEWS.map(([cx, cy]) => (
        <circle key={cx} cx={cx} cy={cy} r={4.5} fill="var(--saffron)" />
      ))}
    </svg>
  );
}
