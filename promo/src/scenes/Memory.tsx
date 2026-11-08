import React from "react";
import memory from "../../public/clips/desktop/memory.json";
import { C, FA, faNum } from "../theme";
import { FPS } from "../timeline";
import {
  AppWindow,
  ClipSpec,
  clipTimeToFrame,
  Footage,
  Kicker,
  Lead,
  progress,
  Reveal,
  Split,
  TapRing,
  Title,
  useFocus,
  useScene,
} from "../ui/kit";

const DESKTOP = { w: 1920, h: 1080 };
const CROP = { x: 540, y: 180, w: 750, h: 690 }; // the Memory Field card
const SCALE = 1.2;
const CLIP_S = memory.duration; // frame-stepped capture: two slow-motion preset glides

export const Memory: React.FC = () => {
  const { frame, dur, at, nearestBeat } = useScene();
  // Normal speed (any other rate resamples frames and judders); trim the opening hold to fit.
  const inS = Math.max(0, Math.min(1.2, CLIP_S - dur / FPS - 0.3));
  const clip: ClipSpec = { src: "clips/desktop/memory.mp4", inS };
  const focus = useFocus(0, 16);

  const [down, up] = memory.events;
  const downA = clipTimeToFrame(clip, down.t);
  const upA = clipTimeToFrame(clip, up.t);
  const cap1 = Math.max(at(0.1), nearestBeat(downA));
  const cap2 = nearestBeat(upA);
  const days = frame < cap2 ? 30 : 0;

  return (
    <Split
      textWidth={660}
      text={
        <>
          <Reveal at={at(0.02)}>
            <Kicker>میدان حافظه</Kicker>
          </Reveal>
          <Reveal at={at(0.06)}>
            <Title>هر نقطه، یک واژه</Title>
          </Reveal>
          <Reveal at={at(0.1)}>
            <Lead>روی منحنی فراموشی خودش.</Lead>
          </Reveal>
          <div style={{ marginBlockStart: 44, opacity: progress(frame, cap1, 10) }}>
            <div style={{ fontFamily: FA, fontSize: 110, fontWeight: 600, color: C.tile, lineHeight: 1.2 }}>
              {days === 0 ? "امروز" : `${faNum(days)} روز بعد`}
            </div>
          </div>
          <div style={{ position: "relative", height: 140 }}>
            <Reveal at={cap1} out={cap2} style={{ position: "absolute", insetInline: 0 }}>
              <Lead color={C.ink}>بدون مرور، نقطه‌ها پایین می‌روند…</Lead>
            </Reveal>
            <Reveal at={cap2} style={{ position: "absolute", insetInline: 0 }}>
              <Lead color={C.ink}>مرور به‌موقع، پیش از افتادن، آن‌ها را بالا نگه می‌دارد.</Lead>
            </Reveal>
          </div>
        </>
      }
      device={
        <div style={focus}>
          <AppWindow width={CROP.w * SCALE}>
            <div style={{ position: "relative" }}>
              <Footage clip={clip} size={DESKTOP} crop={CROP} scale={SCALE} />
              {memory.events.map((e) => (
                <TapRing
                  key={e.label}
                  at={clipTimeToFrame(clip, e.t)}
                  x={(e.x - CROP.x) * SCALE}
                  y={(e.y - CROP.y) * SCALE}
                />
              ))}
            </div>
          </AppWindow>
        </div>
      }
    />
  );
};
