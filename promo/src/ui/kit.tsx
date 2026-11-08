import { Video } from "@remotion/media";
import React, { createContext, useContext } from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { C, DEVICE, FA, LIGHT } from "../theme";
import { FPS } from "../timeline";

export const EASE = Easing.bezier(0.2, 0, 0, 1); // --ease in the app

/* ------------------------------------------------------------------ scene timing */

/** `songOffset`: where in the song (s) the scene's frame 0 is. */
type SceneCtx = { dur: number; beats: number[]; downbeats: number[]; songOffset: number };
export const SceneContext = createContext<SceneCtx>({ dur: 1, beats: [0], downbeats: [0], songOffset: 0 });

/** Beat helpers in scene-local frames. beat(0) is the cut itself (a downbeat). */
export const useScene = () => {
  const ctx = useContext(SceneContext);
  const frame = useCurrentFrame();
  const local = ctx.beats.filter((b) => b >= 0);
  const period = local.length > 1 ? local[1] - local[0] : 15;
  const beat = (n: number) => local[n] ?? (local[local.length - 1] ?? 0) + (n - local.length + 1) * period;
  const nearestBeat = (f: number) =>
    local.reduce((best, b) => (Math.abs(b - f) < Math.abs(best - f) ? b : best), local[0] ?? 0);
  /** The beat nearest to a fraction of the scene: same story at any tempo. */
  const at = (frac: number) => nearestBeat(frac * ctx.dur);
  /** Scene frame at which song time `t` (s) plays. */
  const songFrame = (t: number) => Math.round((t - ctx.songOffset) * FPS);
  return { frame, dur: ctx.dur, beat, nearestBeat, at, period, beats: local, songFrame };
};

/** 0 → 1 starting at `at`, over `len` frames, app easing. */
export const progress = (frame: number, at: number, len = 12) =>
  interpolate(frame, [at, at + len], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE,
  });

/** Fade + rise in at `at`; optional fade out at `out`. */
export const Reveal: React.FC<{
  at: number;
  out?: number;
  rise?: number;
  len?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ at, out, rise = 18, len = 12, style, children }) => {
  const frame = useCurrentFrame();
  const p = progress(frame, at, len);
  const q = out === undefined ? 0 : progress(frame, out, 8);
  return (
    <div
      style={{
        opacity: p * (1 - q),
        transform: `translateY(${(1 - p) * rise - q * 8}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/* ------------------------------------------------------------------ type */

export const Kicker: React.FC<{ children: React.ReactNode; color?: string }> = ({
  children,
  color = C.tile,
}) => (
  <div style={{ fontFamily: FA, fontSize: 30, fontWeight: 500, color, marginBlockEnd: 18 }}>
    {children}
  </div>
);

export const Title: React.FC<{ children: React.ReactNode; size?: number; color?: string }> = ({
  children,
  size = 76,
  color = C.ink,
}) => (
  <div style={{ fontFamily: FA, fontSize: size, fontWeight: 600, lineHeight: 1.45, color }}>
    {children}
  </div>
);

export const Lead: React.FC<{ children: React.ReactNode; color?: string }> = ({
  children,
  color = C.inkMuted,
}) => (
  <div style={{ fontFamily: FA, fontSize: 36, fontWeight: 400, lineHeight: 1.8, color }}>
    {children}
  </div>
);

/** English inside Persian text: isolated, LTR. */
export const En: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => (
  <bdi dir="ltr" style={{ unicodeBidi: "isolate", ...style }}>
    {children}
  </bdi>
);

/* ------------------------------------------------------------------ backdrop + camera */

/** Warm paper with a faint technical grid. `dark` 0..1 blends to the dark palette. */
export const Backdrop: React.FC<{ paper?: string; line?: string }> = ({
  paper = LIGHT.paper,
  line = LIGHT.line,
}) => (
  <AbsoluteFill style={{ backgroundColor: paper }}>
    <svg width={1920} height={1080} style={{ position: "absolute", inset: 0, filter: "blur(0.6px)" }}>
      <defs>
        <pattern id="grid" width={96} height={96} patternUnits="userSpaceOnUse">
          <path d="M 96 0 L 0 0 0 96" fill="none" stroke={line} strokeWidth={1} />
        </pattern>
      </defs>
      <rect width={1920} height={1080} fill="url(#grid)" opacity={0.55} />
    </svg>
  </AbsoluteFill>
);

/** Slow push-in (1.00 → 1.04) over the whole scene, plus a soft fade in after the cut. */
export const Camera: React.FC<{ children: React.ReactNode; dur: number }> = ({ children, dur }) => {
  const frame = useCurrentFrame();
  const s = interpolate(frame, [0, dur], [1, 1.04], { extrapolateRight: "clamp" });
  const o = interpolate(frame, [0, 5], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ transform: `scale(${s})`, opacity: o }}>
      {children}
    </AbsoluteFill>
  );
};

/** Text column on the inline-start (right) side, device on the inline-end side. */
export const Split: React.FC<{ text: React.ReactNode; device: React.ReactNode; textWidth?: number }> = ({
  text,
  device,
  textWidth = 720,
}) => (
  <AbsoluteFill
    dir="rtl"
    style={{
      flexDirection: "row",
      alignItems: "center",
      paddingInline: 150,
      gap: 90,
    }}
  >
    <div style={{ width: textWidth, flexShrink: 0 }}>{text}</div>
    <div style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "center" }}>
      {device}
    </div>
  </AbsoluteFill>
);

/* ------------------------------------------------------------------ footage */

export type ClipSpec = {
  /** clip path under public/, e.g. "clips/phone/study.mp4" */
  src: string;
  /** start inside the clip (s) */
  inS: number;
  rate?: number;
};

/** Frame in the scene at which clip time `t` shows. */
export const clipTimeToFrame = (clip: ClipSpec, t: number) =>
  ((t - clip.inS) / (clip.rate ?? 1)) * FPS;

/** A captured clip at its CSS-pixel size, optionally cropped and scaled. */
export const Footage: React.FC<{
  clip: ClipSpec;
  size: { w: number; h: number };
  crop?: { x: number; y: number; w: number; h: number };
  scale?: number;
}> = ({ clip, size, crop, scale = 1 }) => {
  const box = crop ?? { x: 0, y: 0, ...size };
  return (
    <div
      style={{
        width: box.w * scale,
        height: box.h * scale,
        overflow: "hidden",
        position: "relative",
        direction: "ltr",
      }}
    >
      <Video
        src={staticFile(clip.src)}
        trimBefore={Math.round(clip.inS * FPS)}
        playbackRate={clip.rate ?? 1}
        muted
        style={{
          position: "absolute",
          width: size.w * scale,
          height: size.h * scale,
          top: -box.y * scale,
          left: -box.x * scale,
          maxWidth: "none",
        }}
      />
    </div>
  );
};

/* ------------------------------------------------------------------ device frames (plain shapes) */

/** Depth-of-field focus pull: blurred → sharp when the device enters. */
export const useFocus = (at = 0, len = 14) => {
  const frame = useCurrentFrame();
  const p = progress(frame, at, len);
  return { filter: `blur(${(1 - p) * 10}px)`, opacity: p, transform: `translateY(${(1 - p) * 30}px)` };
};

export const Phone: React.FC<{ children: React.ReactNode; scale?: number; style?: React.CSSProperties }> = ({
  children,
  scale = 1,
  style,
}) => {
  const bezel = 13 * scale;
  return (
    <div
      style={{
        padding: bezel,
        borderRadius: 58 * scale,
        backgroundColor: DEVICE,
        boxShadow: "0 40px 80px -30px rgba(28,35,48,0.45), 0 0 0 1.5px #3a4252 inset",
        ...style,
      }}
    >
      <div style={{ borderRadius: 46 * scale, overflow: "hidden", position: "relative" }}>
        {children}
      </div>
    </div>
  );
};

export const Laptop: React.FC<{ children: React.ReactNode; screenW: number; style?: React.CSSProperties }> = ({
  children,
  screenW,
  style,
}) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", ...style }}>
    <div
      style={{
        padding: 16,
        paddingBlockEnd: 22,
        borderRadius: 22,
        backgroundColor: DEVICE,
        boxShadow: "0 40px 80px -36px rgba(28,35,48,0.45)",
      }}
    >
      <div style={{ borderRadius: 6, overflow: "hidden" }}>{children}</div>
    </div>
    <div
      style={{
        width: screenW + 140,
        height: 18,
        backgroundColor: "#2a3140",
        borderEndStartRadius: 14,
        borderEndEndRadius: 14,
        borderStartStartRadius: 3,
        borderStartEndRadius: 3,
        boxShadow: "0 24px 40px -20px rgba(28,35,48,0.5)",
      }}
    />
  </div>
);

/** A plain app window: thin title bar with an address pill. */
export const AppWindow: React.FC<{ children: React.ReactNode; width: number }> = ({ children, width }) => (
  <div
    style={{
      width,
      borderRadius: 18,
      overflow: "hidden",
      backgroundColor: C.surface,
      border: `1.5px solid ${C.line}`,
      boxShadow: "0 40px 90px -40px rgba(28,35,48,0.4)",
    }}
  >
    <div
      style={{
        height: 46,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderBlockEnd: `1.5px solid ${C.line}`,
      }}
    >
      <div style={{ width: 280, height: 20, borderRadius: 10, backgroundColor: C.paper }} />
    </div>
    {children}
  </div>
);

/** A soft ring where a tap happened in the captured clip. */
export const TapRing: React.FC<{ at: number; x: number; y: number }> = ({ at, x, y }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (frame < at || p >= 1) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x - 30,
        top: y - 30,
        width: 60,
        height: 60,
        borderRadius: 30,
        border: `3px solid ${C.saffron}`,
        opacity: 1 - p,
        transform: `scale(${0.5 + p})`,
      }}
    />
  );
};
