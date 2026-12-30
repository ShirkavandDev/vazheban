import { Audio } from "@remotion/media";
import React from "react";
import { AbsoluteFill, Easing, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { z } from "zod";
import { Cards, planCards } from "./scenes/Cards";
import { Cta } from "./scenes/Cta";
import { Everywhere } from "./scenes/Everywhere";
import { Hood } from "./scenes/Hood";
import { Ink } from "./scenes/Ink";
import { Adaptive, Curve, Data, Progress, Rating, Reliable } from "./scenes/Long";
import { Memory } from "./scenes/Memory";
import { Placement } from "./scenes/Placement";
import { Problem } from "./scenes/Problem";
import { FADE_IN_S, FADE_OUT_S, FPS, SceneId, Timeline } from "./timeline";
import { Backdrop, Camera, SceneContext } from "./ui/kit";

export const promoSchema = z.object({
  track: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  /** Shown as text and as the QR code in the last scene. */
  siteUrl: z.string(),
});
export type PromoProps = z.infer<typeof promoSchema> & { timeline?: Timeline };

/** Scene-local beat frames, as the scenes see them. */
const localBeats = (tl: Timeline, from: number, dur: number) =>
  tl.beats.map((b) => b - from).filter((b) => b >= 0 && b < dur);

const Music: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const frame = useCurrentFrame();
  const end = tl.totalFrames;
  // Duck under the movie dialogue in the cards scene.
  const cards = tl.scenes.find((s) => s.id === "cards");
  const dialog = cards ? planCards(cards.dur, localBeats(tl, cards.from, cards.dur)).audio : null;
  const a = cards && dialog ? cards.from + dialog.from : -100;
  const b = cards && dialog ? cards.from + dialog.to : -50;
  const duck = interpolate(frame, [a - 10, a, b, b + 12], [1, 0.3, 0.3, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fade = interpolate(
    frame,
    [0, FADE_IN_S * FPS, end - FADE_OUT_S * FPS, end],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) },
  );
  return <Audio src={staticFile(tl.music)} trimBefore={Math.round(tl.musicStart * FPS)} volume={fade * duck} />;
};

export const Promo: React.FC<PromoProps> = ({ siteUrl, timeline }) => {
  if (!timeline) return null; // filled in by calculateMetadata
  const render = (id: SceneId) => {
    switch (id) {
      case "ink":
        return <Ink />;
      case "problem":
        return <Problem />;
      case "placement":
        return <Placement />;
      case "cards":
        return <Cards />;
      case "memory":
        return <Memory />;
      case "everywhere":
        return <Everywhere />;
      case "hood":
        return <Hood />;
      case "adaptive":
        return <Adaptive />;
      case "rating":
        return <Rating />;
      case "curve":
        return <Curve />;
      case "progress":
        return <Progress />;
      case "data":
        return <Data />;
      case "reliable":
        return <Reliable />;
      case "cta":
        return <Cta siteUrl={siteUrl} />;
    }
  };
  return (
    <AbsoluteFill>
      <Backdrop />
      {timeline.scenes.map((s) => (
        <Sequence key={s.id} name={s.id} from={s.from} durationInFrames={s.dur} premountFor={FPS}>
          <SceneContext.Provider
            value={{
              dur: s.dur,
              beats: localBeats(timeline, s.from, s.dur),
              downbeats: timeline.downbeats.map((b) => b - s.from).filter((b) => b >= 0 && b < s.dur),
              songOffset: timeline.musicStart + s.from / FPS,
            }}
          >
            <Camera dur={s.dur}>{render(s.id)}</Camera>
          </SceneContext.Provider>
        </Sequence>
      ))}
      <Music tl={timeline} />
    </AbsoluteFill>
  );
};
