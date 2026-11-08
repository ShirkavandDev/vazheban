import { Video } from "@remotion/media";
import React from "react";
import { AbsoluteFill, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import movies from "../../public/movies/movies.json";
import study from "../../public/clips/phone/study.json";
import { C, EN, FA } from "../theme";
import { FPS } from "../timeline";
import { Footage, Kicker, Phone, progress, Split, TapRing, Title, useFocus, useScene } from "../ui/kit";

const PHONE = { w: 390, h: 844 };
// Two pieces of the phone study clip, both at normal speed (no resampling judder):
// A = flip → meaning → 🔊, B = the movies tab (the clip waits there before «خوب»).
const A_IN = 1.3;
const B_IN = 8.45;
const A_LEN_S = 4.4;
const MOVIE_GAP = 8; // frames between the two movie lines

const tapAt = (label: string) => study.events.find((e) => e.label === label);

/**
 * Where the cut and the movie lines fall in a scene of `dur` frames. Pure, so the soundtrack
 * (Promo.tsx) can duck the music under the dialogue.
 */
export const planCards = (dur: number, beats: number[]) => {
  const nearest = (f: number) => beats.reduce((b, x) => (Math.abs(x - f) < Math.abs(b - f) ? x : b), beats[0] ?? f);
  const cut = nearest(A_LEN_S * FPS);
  const toFrame = (t: number) => (t < B_IN ? (t - A_IN) * FPS : cut + (t - B_IN) * FPS);
  const movies0 = Math.round(toFrame((tapAt("tab-movies")?.t ?? B_IN) + 0.35));
  let at = movies0;
  const lines = movies.clips.map((c) => {
    const len = Math.round(((c.toMs - c.fromMs) / 1000) * FPS);
    const line = { ...c, from: at, len };
    at += len + MOVIE_GAP;
    return line;
  });
  const audio = { from: movies0, to: Math.min(dur, at - MOVIE_GAP) };
  return { cut, toFrame, movies0, lines, audio };
};

const CAPTIONS: Record<string, string> = {
  flip: "کارت برمی‌گردد: معنی فارسی، تعریف و مثال",
  speak: "تلفظ واقعی، با یک لمس",
  "tab-movies": "در فیلم‌ها: همین واژه در گفتار واقعی",
};

/** 🔊 → a short waveform beside the phone. */
const Waveform: React.FC<{ at: number; len: number }> = ({ at, len }) => {
  const frame = useCurrentFrame();
  const t = frame - at;
  if (t < 0 || t > len + 10) return null;
  const fade = interpolate(t, [0, 6, len, len + 10], [0, 1, 1, 0]);
  const bars = 22;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 7, height: 120, opacity: fade }}>
      {Array.from({ length: bars }, (_, i) => {
        const env = Math.sin((Math.PI * (i + 1)) / (bars + 1));
        const wob = 0.55 + 0.45 * Math.sin(t * 0.55 + i * 1.7) * Math.cos(t * 0.31 + i * 0.9);
        const h = 10 + 100 * env * Math.abs(wob) * Math.min(1, t / 8);
        return <div key={i} style={{ width: 7, height: h, borderRadius: 4, backgroundColor: C.tile }} />;
      })}
    </div>
  );
};

type Line = ReturnType<typeof planCards>["lines"][number];

/** One movie line with word-by-word subtitles (timings from PlayPhrase). */
const MovieLine: React.FC<{ line: Line }> = ({ line }) => {
  const frame = useCurrentFrame(); // local to the line's Sequence
  const ms = line.fromMs + (frame / FPS) * 1000;
  return (
    <>
      <div style={{ width: 328, height: 184, borderRadius: 12, overflow: "hidden", backgroundColor: "#000" }}>
        <Video
          src={staticFile(line.file)}
          trimBefore={Math.round((line.fromMs / 1000) * FPS)}
          volume={1}
          objectFit="contain"
          style={{ width: 328, height: 184 }}
        />
      </div>
      <div
        dir="ltr"
        style={{ fontFamily: EN, fontSize: 21, lineHeight: 1.45, color: C.ink, textAlign: "center", marginBlockStart: 10, minHeight: 62 }}
      >
        {line.words.map((w, i) => {
          const said = ms >= w.start - 40;
          const hit = "hit" in w && w.hit;
          return (
            <span key={i} style={{ color: hit ? C.tile : C.ink, opacity: said ? 1 : 0.28, fontWeight: hit ? 700 : 400 }}>
              {w.text}{" "}
            </span>
          );
        })}
      </div>
      <div style={{ fontFamily: FA, fontSize: 15, color: C.inkMuted, textAlign: "center" }}>
        <bdi dir="ltr">{line.info}</bdi> · از <bdi dir="ltr">PlayPhrase</bdi>
      </div>
    </>
  );
};

/** Covers the movies tab's "YouGlish didn't load" note with the clips (video-only stand-in). */
const MoviePanel: React.FC<{ lines: Line[]; from: number }> = ({ lines, from }) => {
  const frame = useCurrentFrame();
  const p = progress(frame, from, 14);
  if (frame < from) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 31,
        top: 352,
        width: 328,
        height: 296,
        paddingBlockStart: 10,
        backgroundColor: C.surface,
        opacity: p,
        transform: `translateY(${(1 - p) * 60}px)`,
      }}
    >
      {lines.map((l, i) => (
        <Sequence key={l.file} from={l.from} durationInFrames={i === lines.length - 1 ? undefined : l.len + MOVIE_GAP} layout="none">
          <MovieLine line={l} />
        </Sequence>
      ))}
    </div>
  );
};

export const Cards: React.FC = () => {
  const { frame, dur, at, nearestBeat, period, beats } = useScene();
  const plan = planCards(dur, beats);
  const focus = useFocus(0, 16);

  const shown = study.events.filter((e) => (e.t >= A_IN && e.t < A_IN + plan.cut / FPS) || (e.t >= B_IN && plan.toFrame(e.t) < dur));
  const caps = shown
    .filter((e) => e.label in CAPTIONS)
    .map((e) => ({ label: e.label, at: Math.max(at(0.12), nearestBeat(plan.toFrame(e.t))) }));
  const speak = tapAt("speak");
  const speakAt = speak ? plan.toFrame(speak.t) : -1;

  return (
    <Split
      text={
        <>
          <div style={{ opacity: progress(frame, at(0.02)) }}>
            <Kicker>کارت واژه</Kicker>
          </div>
          <div style={{ opacity: progress(frame, at(0.06)) }}>
            <Title>هر واژه، کامل</Title>
          </div>
          <div style={{ position: "relative", height: 260, marginBlockStart: 40 }}>
            {caps.map((c, i) => {
              const next = caps[i + 1]?.at;
              const p = progress(frame, c.at, 12);
              const q = next === undefined ? 0 : progress(frame, next, 8);
              if (p === 0 || q === 1) return null;
              const slide = c.label === "tab-movies" ? 60 : 22;
              return (
                <div
                  key={c.label}
                  style={{
                    position: "absolute",
                    insetInline: 0,
                    insetBlockStart: 0,
                    opacity: p * (1 - q),
                    transform: `translateY(${(1 - p) * slide - q * 14}px)`,
                    paddingInlineStart: 28,
                    borderInlineStart: `5px solid ${C.saffron}`,
                    fontFamily: FA,
                    fontSize: 46,
                    fontWeight: 500,
                    lineHeight: 1.6,
                    color: C.ink,
                  }}
                >
                  {CAPTIONS[c.label]}
                </div>
              );
            })}
          </div>
        </>
      }
      device={
        <div style={{ ...focus, position: "relative" }}>
          <Phone>
            <Sequence durationInFrames={plan.cut} layout="none">
              <Footage clip={{ src: "clips/phone/study.mp4", inS: A_IN }} size={PHONE} />
            </Sequence>
            <Sequence from={plan.cut} layout="none">
              <Footage clip={{ src: "clips/phone/study.mp4", inS: B_IN }} size={PHONE} />
            </Sequence>
            <AbsoluteFill>
              {shown.map((e, i) => (
                <TapRing key={i} at={plan.toFrame(e.t)} x={e.x} y={e.y} />
              ))}
              <MoviePanel lines={plan.lines} from={plan.movies0} />
            </AbsoluteFill>
          </Phone>
          {speak && (
            <div style={{ position: "absolute", insetInlineStart: "100%", insetBlockStart: 13 + speak.y - 60, paddingInlineStart: 30 }}>
              <Waveform at={speakAt} len={Math.max(2 * period, 40)} />
            </div>
          )}
        </div>
      }
    />
  );
};
