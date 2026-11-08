import React from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { C, EN, FA } from "../theme";
import { Kicker, Lead, progress, Reveal, Title, useScene } from "../ui/kit";

// A line diagram, read right → left: browser UI → API → scheduler / database.
const BW = 300;
const BH = 132;
const NODES = {
  next: { x: 1530, y: 560, en: "Next.js", fa: "رابط کاربری" },
  api: { x: 1010, y: 560, en: "FastAPI", fa: "API و منطق برنامه" },
  fsrs: { x: 500, y: 560, en: "FSRS", fa: "زمان‌بندی مرور" },
  db: { x: 1010, y: 870, en: "SQLite", fa: "پایگاه داده" },
};
const PY = { x0: 320, x1: 1190, y0: 450, y1: 680 }; // the Python box around API + FSRS

type NodeKey = keyof typeof NODES;

const Box: React.FC<{ k: NodeKey; p: number }> = ({ k, p }) => {
  const n = NODES[k];
  return (
    <g>
      <rect
        x={n.x - BW / 2}
        y={n.y - BH / 2}
        width={BW}
        height={BH}
        rx={18}
        fill={C.surface}
        fillOpacity={p}
        stroke={k === "fsrs" ? C.tile : C.ink}
        strokeWidth={2.5}
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - p}
      />
    </g>
  );
};

const Label: React.FC<{ k: NodeKey; p: number }> = ({ k, p }) => {
  const n = NODES[k];
  return (
    <div
      style={{
        position: "absolute",
        left: n.x - BW / 2,
        top: n.y - BH / 2,
        width: BW,
        height: BH,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        opacity: p,
      }}
    >
      <div dir="ltr" style={{ fontFamily: EN, fontSize: 46, color: k === "fsrs" ? C.tile : C.ink, lineHeight: 1.2 }}>
        {n.en}
      </div>
      <div dir="rtl" style={{ fontFamily: FA, fontSize: 24, color: C.inkMuted }}>
        {n.fa}
      </div>
    </div>
  );
};

const Edge: React.FC<{ d: string; p: number }> = ({ d, p }) => (
  <path
    d={d}
    fill="none"
    stroke={C.ink}
    strokeWidth={2}
    pathLength={1}
    strokeDasharray={1}
    strokeDashoffset={1 - p}
  />
);

const E1 = `M ${NODES.next.x - BW / 2} 560 L ${NODES.api.x + BW / 2} 560`;
const E2 = `M ${NODES.api.x - BW / 2} 560 L ${NODES.fsrs.x + BW / 2} 560`;
const E3 = `M 1010 ${560 + BH / 2} L 1010 ${870 - BH / 2}`;

export const Hood: React.FC = () => {
  const { frame, at } = useScene();
  const step = (a: number, b: number) => progress(frame, at(a), Math.max(8, at(b) - at(a)));
  const pNext = step(0.08, 0.2);
  const pE1 = step(0.2, 0.28);
  const pApi = step(0.28, 0.38);
  const pPy = step(0.36, 0.48);
  const pE2 = step(0.46, 0.54);
  const pFsrs = step(0.54, 0.62);
  const pE3 = step(0.6, 0.68);
  const pDb = step(0.66, 0.76);

  // A saffron "review point" travels Next.js → FastAPI → FSRS once everything is drawn.
  const travel = interpolate(frame, [at(0.78), at(0.98)], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const dotX = interpolate(travel, [0, 1], [NODES.next.x - BW / 2, NODES.fsrs.x + BW / 2]);

  return (
    <AbsoluteFill>
      <AbsoluteFill dir="rtl" style={{ paddingInline: 150, paddingBlockStart: 90 }}>
        <Reveal at={at(0.02)}>
          <Kicker>زیر کاپوت</Kicker>
        </Reveal>
        <Reveal at={at(0.05)}>
          <Title size={64}>منطق در پایتون، رابط در وب</Title>
        </Reveal>
        <Reveal at={at(0.1)}>
          <Lead>زمان‌بندی مرور، آزمون تعیین سطح و آمار، همه در سمت سرور.</Lead>
        </Reveal>
      </AbsoluteFill>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <rect
          x={PY.x0}
          y={PY.y0}
          width={PY.x1 - PY.x0}
          height={PY.y1 - PY.y0}
          rx={26}
          fill="none"
          stroke={C.tile}
          strokeWidth={1.8}
          strokeDasharray="10 9"
          opacity={pPy}
        />
        <Edge d={E1} p={pE1} />
        <Edge d={E2} p={pE2} />
        <Edge d={E3} p={pE3} />
        <Box k="next" p={pNext} />
        <Box k="api" p={pApi} />
        <Box k="fsrs" p={pFsrs} />
        <Box k="db" p={pDb} />
        {travel > 0 && travel < 1 && <circle cx={dotX} cy={560} r={10} fill={C.saffron} />}
      </svg>
      <div
        dir="ltr"
        style={{
          position: "absolute",
          left: PY.x0 + 24,
          top: PY.y0 - 46,
          fontFamily: EN,
          fontSize: 34,
          color: C.tile,
          opacity: pPy,
        }}
      >
        Python
      </div>
      <Label k="next" p={progress(frame, at(0.16), 10)} />
      <Label k="api" p={progress(frame, at(0.34), 10)} />
      <Label k="fsrs" p={progress(frame, at(0.6), 10)} />
      <Label k="db" p={progress(frame, at(0.72), 10)} />
    </AbsoluteFill>
  );
};
