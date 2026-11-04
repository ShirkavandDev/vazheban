/** Eight-point shamseh star with a saffron centre: a tile motif and a "review point". */
const STAR = Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 === 0 ? 11 : 7.4;
  const a = (Math.PI / 8) * i - Math.PI / 2;
  return `${(12 + r * Math.cos(a)).toFixed(2)},${(12 + r * Math.sin(a)).toFixed(2)}`;
}).join(" ");

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <polygon points={STAR} fill="none" stroke="var(--tile)" strokeWidth={1.6} strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.6" fill="var(--saffron)" />
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 text-ink">
      <LogoMark size={size} />
      <span className="text-lead font-semibold">واژه‌بان</span>
    </span>
  );
}
