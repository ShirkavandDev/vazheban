import QRCode from "qrcode";
import React, { useMemo } from "react";
import { AbsoluteFill, interpolate } from "remotion";
import { C, FA } from "../theme";
import { Reveal, useFocus, useScene } from "../ui/kit";
import { LogoMark, useBeatPulse } from "./Ink";

const Qr: React.FC<{ text: string; size: number }> = ({ text, size }) => {
  const { cells, n } = useMemo(() => {
    const q = QRCode.create(text, { errorCorrectionLevel: "M" });
    const m = q.modules;
    const out: [number, number][] = [];
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(x, y)) out.push([x, y]);
    return { cells: out, n: m.size };
  }, [text]);
  const quiet = 3;
  return (
    <svg width={size} height={size} viewBox={`${-quiet} ${-quiet} ${n + 2 * quiet} ${n + 2 * quiet}`} shapeRendering="crispEdges">
      <rect x={-quiet} y={-quiet} width={n + 2 * quiet} height={n + 2 * quiet} fill="#ffffff" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={C.ink} />
      ))}
    </svg>
  );
};

/** "http://1.2.3.4/" → "1.2.3.4" for display. */
const pretty = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

export const Cta: React.FC<{ siteUrl: string }> = ({ siteUrl }) => {
  const { frame, dur, at } = useScene();
  const pulse = useBeatPulse();
  const focus = useFocus(at(0.22), 16);
  const out = interpolate(frame, [dur - 24, dur], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill dir="rtl" style={{ alignItems: "center", justifyContent: "center", opacity: out }}>
      <div style={{ display: "flex", alignItems: "center", gap: 90 }}>
        <div>
          <Reveal at={0}>
            <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
              <LogoMark size={104} pulse={pulse} />
              <div style={{ fontFamily: FA, fontSize: 128, fontWeight: 600, color: C.ink, lineHeight: 1.3 }}>
                واژه‌بان
              </div>
            </div>
          </Reveal>
          <Reveal at={at(0.08)}>
            <div style={{ fontFamily: FA, fontSize: 50, color: C.ink, marginBlockStart: 10 }}>
              هر واژه، درست پیش از فراموشی
            </div>
          </Reveal>
          <Reveal at={at(0.3)}>
            <div style={{ marginBlockStart: 54, fontFamily: FA, fontSize: 32, color: C.inkMuted }}>
              همین حالا امتحانش کنید:
            </div>
            <div dir="ltr" style={{ fontFamily: FA, fontSize: 64, fontWeight: 500, color: C.tile, textAlign: "end" }}>
              <bdi>{pretty(siteUrl)}</bdi>
            </div>
          </Reveal>
        </div>
        <div style={{ ...focus, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div
            style={{
              padding: 18,
              borderRadius: 26,
              backgroundColor: "#ffffff",
              border: `1.5px solid ${C.line}`,
              boxShadow: "0 30px 70px -36px rgba(28,35,48,0.45)",
            }}
          >
            <Qr text={siteUrl} size={340} />
          </div>
          <div style={{ fontFamily: FA, fontSize: 28, color: C.inkMuted }}>با دوربین گوشی اسکن کنید</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
