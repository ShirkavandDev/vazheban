import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { C, EN, FA } from "../theme";
import { progress, Reveal, Title, useScene } from "../ui/kit";

// Chart box (canvas px). Time runs left → right, like the app's charts.
const X0 = 210;
const X1 = 1010;
const Y0 = 250; // 100%
const Y1 = 810; // 0%
const TAU = 0.28; // decay constant in chart-width units: steep, then flattening
const R = (u: number) => Math.exp(-u / TAU) * 0.82 + 0.18 * Math.exp(-u / 3);
const px = (u: number) => X0 + u * (X1 - X0);
const py = (r: number) => Y1 - r * (Y1 - Y0);

// Words from the 504 list (word list only), appearing one after another from the start.
const WORDS = [
  { w: "abandon", x: 300, y: 470, s: 46 },
  { w: "vacant", x: 820, y: 560, s: 46 },
  { w: "oath", x: 640, y: 470, s: 48 },
  { w: "hardship", x: 250, y: 640, s: 44 },
  { w: "frigid", x: 560, y: 700, s: 46 },
];
// Words the singer sings over this scene (track 2), each shown at its sung onset (song time,
// seconds, from beats/lyrics.py). Placed left → right so they read in order.
const SUNG = [
  { w: "don't", t: 21.7, x: 300, y: 262, s: 54 },
  { w: "take", t: 22.42, x: 420, y: 320, s: 52 },
  { w: "your", t: 22.66, x: 560, y: 290, s: 50 },
  { w: "love", t: 23.0, x: 690, y: 330, s: 56 },
  { w: "Hollywood", t: 23.66, x: 790, y: 380, s: 52 },
];

export const Problem: React.FC = () => {
  const { frame, dur, at, songFrame } = useScene();
  const sung = SUNG.map((x) => ({ ...x, born: songFrame(x.t) })).filter((x) => x.born >= 0 && x.born < dur - 20);
  const words = [
    ...WORDS.map((x, i) => ({ ...x, born: Math.round(dur * 0.03 + i * dur * 0.05), tau: 0.35 + (i % 3) * 0.12 })),
    // Sung words fade slowly: they are still readable when the scene ends.
    ...sung.map((x) => ({ ...x, tau: 1.4 })),
  ];
  const draw = progress(frame, at(0.08), at(0.7) - at(0.08));
  const n = 64;
  const pts = Array.from({ length: n + 1 }, (_, i) => {
    const u = (i / n) * draw;
    return `${px(u).toFixed(1)},${py(R(u)).toFixed(1)}`;
  }).join(" ");
  const head = { x: px(draw), y: py(R(draw)) };

  return (
    <AbsoluteFill>
      {/* drifting words: each fades on its own forgetting curve */}
      {words.map((it) => {
        const born = it.born;
        const t = Math.max(0, frame - born) / (dur * 0.55);
        const appear = progress(frame, born, 6);
        const keep = Math.exp(-t / it.tau);
        const drift = interpolate(frame - born, [0, dur], [0, 1], { extrapolateLeft: "clamp" });
        return (
          <div
            key={it.w}
            dir="ltr"
            style={{
              position: "absolute",
              left: it.x,
              top: it.y,
              fontFamily: EN,
              fontSize: it.s,
              color: C.ink,
              opacity: appear * keep * 0.85,
              transform: `translate(${-drift * 40}px, ${drift * 46}px)`,
              filter: `blur(${(1 - keep) * 3}px)`,
            }}
          >
            {it.w}
          </div>
        );
      })}

      {/* the forgetting curve */}
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <g stroke={C.inkMuted} strokeWidth={1.5} opacity={progress(frame, 0, 10) * 0.7}>
          <line x1={X0} y1={Y0 - 20} x2={X0} y2={Y1} />
          <line x1={X0} y1={Y1} x2={X1 + 20} y2={Y1} />
          {[0.25, 0.5, 0.75, 1].map((r) => (
            <line key={r} x1={X0 - 8} x2={X0} y1={py(r)} y2={py(r)} />
          ))}
        </g>
        <line
          x1={X0}
          x2={X1}
          y1={py(1)}
          y2={py(1)}
          stroke={C.line}
          strokeWidth={1.5}
          strokeDasharray="6 8"
        />
        <polyline points={pts} fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        {draw > 0.002 && <circle cx={head.x} cy={head.y} r={11} fill={C.saffron} />}
      </svg>
      <div
        dir="rtl"
        style={{
          position: "absolute",
          left: X0 - 150,
          top: Y0 - 70,
          width: 300,
          textAlign: "center",
          fontFamily: FA,
          fontSize: 26,
          color: C.inkMuted,
          opacity: progress(frame, 4, 10),
        }}
      >
        به یاد ماندن
      </div>
      <div
        dir="rtl"
        style={{
          position: "absolute",
          left: X1 - 60,
          top: Y1 + 18,
          fontFamily: FA,
          fontSize: 26,
          color: C.inkMuted,
          opacity: progress(frame, 4, 10),
        }}
      >
        زمان →
      </div>

      {/* text, inline-start side */}
      <AbsoluteFill dir="rtl" style={{ paddingInline: 160, justifyContent: "center" }}>
        <div style={{ width: 820 }}>
          <Reveal at={at(0.12)}>
            <Title size={92}>یاد می‌گیریم…</Title>
          </Reveal>
          <Reveal at={at(0.42)}>
            <Title size={92} color={C.pomegranate}>
              ولی فراموش می‌کنیم
            </Title>
          </Reveal>
          <Reveal at={at(0.6)}>
            <div style={{ fontFamily: FA, fontSize: 32, color: C.inkMuted, marginBlockStart: 26, lineHeight: 1.8 }}>
              منحنی فراموشی: بیشترین افت در همان روزهای اول است.
            </div>
          </Reveal>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
