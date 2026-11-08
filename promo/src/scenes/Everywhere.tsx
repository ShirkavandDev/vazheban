import React from "react";
import { AbsoluteFill, interpolateColors } from "remotion";
import dash from "../../public/clips/desktop/dashboard.json";
import { DARK, FA, LIGHT } from "../theme";
import { FPS } from "../timeline";
import {
  Backdrop,
  ClipSpec,
  clipTimeToFrame,
  Footage,
  Laptop,
  Phone,
  progress,
  Reveal,
  useFocus,
  useScene,
} from "../ui/kit";

const IN_S = 6.2; // about here: bottom of the page, scroll back up, the theme switch
const OUT_S = 13.6;
const DESK_CROP = { x: 480, y: 0, w: 1440, h: 810 };
const LAPTOP_SCALE = 0.66;
const PHONE_SCALE = 0.78;

export const Everywhere: React.FC = () => {
  const { frame, dur, at, nearestBeat } = useScene();
  // Normal speed; start late enough that the theme switch is inside the scene.
  const inS = Math.max(IN_S - 1, OUT_S - dur / FPS);
  const desk: ClipSpec = { src: "clips/desktop/dashboard.mp4", inS };
  const phone: ClipSpec = { src: "clips/phone/dashboard.mp4", inS };
  const focusA = useFocus(0, 16);
  const focusB = useFocus(4, 16);

  const darkEvent = dash.events.find((e) => e.type === "tap");
  const darkAt = darkEvent ? clipTimeToFrame(desk, darkEvent.t) : dur + 1;
  const dark = progress(frame, darkAt + 2, 10);
  const ink = interpolateColors(dark, [0, 1], [LIGHT.ink, DARK.ink]);
  const muted = interpolateColors(dark, [0, 1], [LIGHT.inkMuted, DARK.inkMuted]);
  const capAt = Math.max(nearestBeat(darkAt), at(0.3));

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: dark }}>
        <Backdrop paper={DARK.paper} line={DARK.line} />
      </AbsoluteFill>
      <AbsoluteFill dir="rtl" style={{ alignItems: "center", paddingBlockStart: 70 }}>
        <Reveal at={at(0.04)}>
          <div style={{ fontFamily: FA, fontSize: 66, fontWeight: 600, color: ink, lineHeight: 1.5 }}>
            روی لپ‌تاپ و گوشی، همان پیشرفت
          </div>
        </Reveal>
        <div style={{ position: "relative", height: 60, width: 1200, textAlign: "center" }}>
          <Reveal at={at(0.1)} out={capAt} style={{ position: "absolute", insetInline: 0 }}>
            <div style={{ fontFamily: FA, fontSize: 34, color: muted }}>یک حساب، همه‌جا همگام</div>
          </Reveal>
          <Reveal at={capAt} style={{ position: "absolute", insetInline: 0 }}>
            <div style={{ fontFamily: FA, fontSize: 34, color: muted }}>روشن یا تیره، هرطور راحت‌ترید</div>
          </Reveal>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 70, marginBlockStart: 40 }}>
          <div style={focusB}>
            <Phone scale={PHONE_SCALE}>
              <Footage clip={phone} size={{ w: 390, h: 844 }} scale={PHONE_SCALE} />
            </Phone>
          </div>
          <div style={{ ...focusA, marginBlockEnd: 30 }}>
            <Laptop screenW={DESK_CROP.w * LAPTOP_SCALE}>
              <Footage clip={desk} size={{ w: 1920, h: 1080 }} crop={DESK_CROP} scale={LAPTOP_SCALE} />
            </Laptop>
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
