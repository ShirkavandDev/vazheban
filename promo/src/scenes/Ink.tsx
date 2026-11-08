import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { C, FA } from "../theme";
import { progress, Reveal, useScene } from "../ui/kit";

/** The app's eight-point shamseh star (components/logo.tsx), drawn as a stroke. */
const STAR = Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 === 0 ? 11 : 7.4;
  const a = (Math.PI / 8) * i - Math.PI / 2;
  return `${(12 + r * Math.cos(a)).toFixed(2)},${(12 + r * Math.sin(a)).toFixed(2)}`;
}).join(" ");
const STAR_LEN = 16 * 4.92; // perimeter of the star polygon (approx.)

export const LogoMark: React.FC<{ size: number; draw?: number; dot?: number; pulse?: number }> = ({
  size,
  draw = 1,
  dot = 1,
  pulse = 0,
}) => (
  <svg viewBox="0 0 24 24" width={size} height={size}>
    <polygon
      points={STAR}
      fill="none"
      stroke={C.tile}
      strokeWidth={1.4}
      strokeLinejoin="round"
      strokeDasharray={STAR_LEN}
      strokeDashoffset={STAR_LEN * (1 - draw)}
    />
    <circle cx="12" cy="12" r={2.6 * dot * (1 + 0.18 * pulse)} fill={C.saffron} />
  </svg>
);

/** Saffron dot "breathes" on each beat. */
export const useBeatPulse = () => {
  const { frame, beats } = useScene();
  const last = [...beats].reverse().find((b) => b <= frame);
  return last === undefined ? 0 : interpolate(frame - last, [0, 3, 10], [0, 1, 0], { extrapolateRight: "clamp" });
};

// One calligraphic stroke, right → left (the reading direction), with a small upturn at the end.
const STROKE = "M 1340 640 C 1180 600, 1000 668, 860 642 C 740 620, 650 610, 580 640 C 548 654, 540 676, 560 690";

export const Ink: React.FC = () => {
  const { frame, at } = useScene();
  const pulse = useBeatPulse();
  const d = progress(frame, 2, at(0.42) - 2);
  // The word is uncovered right → left just behind the tip of the stroke.
  const reveal = interpolate(d, [0, 1], [0, 100]);
  const star = progress(frame, at(0.42), at(0.58) - at(0.42));
  const dot = progress(frame, at(0.58), 8);

  return (
    <AbsoluteFill dir="rtl" style={{ alignItems: "center", justifyContent: "center" }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <path
          d={STROKE}
          fill="none"
          stroke={C.tile}
          strokeWidth={7}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - d}
        />
      </svg>
      <div style={{ display: "flex", alignItems: "center", gap: 36, marginBlockStart: -110 }}>
        <div style={{ opacity: star > 0 ? 1 : 0 }}>
          <LogoMark size={150} draw={star} dot={dot} pulse={pulse} />
        </div>
        <div
          style={{
            fontFamily: FA,
            fontSize: 190,
            fontWeight: 600,
            color: C.ink,
            lineHeight: 1.3,
            clipPath: `inset(0 0 0 ${100 - reveal}%)`,
          }}
        >
          واژه‌بان
        </div>
      </div>
      <div style={{ position: "absolute", insetBlockStart: 740, width: "100%", textAlign: "center" }}>
        <Reveal at={at(0.6)} len={16}>
          <div style={{ fontFamily: FA, fontSize: 52, fontWeight: 400, color: C.inkMuted }}>
            هر واژه، درست پیش از فراموشی
          </div>
        </Reveal>
      </div>
    </AbsoluteFill>
  );
};
