import React from "react";
import { AbsoluteFill, Freeze, interpolate, Sequence } from "remotion";
import lyrics from "../../beats/lyrics-2.json";
import { C, EN, FA, faNum } from "../theme";
import {
  ClipSpec,
  EASE,
  Footage,
  Kicker,
  Lead,
  Phone,
  Reveal,
  progress,
  Split,
  TapRing,
  Title,
  useFocus,
  useScene,
} from "../ui/kit";

/** The phone capture's result screen shows this estimate (it varies per capture: S12 notes). */
export const PLACEMENT_RESULT = 3000;
const PHONE = { w: 390, h: 844 };

// The yes/no screen, measured on the phone capture (CSS px). The capture is frozen on a frame
// with one answer given ("familiar" on screen); word, counter, bar and presses are redrawn so
// each new word appears when the singer sings it (lyrics-2.json, vocabulary words only).
const BASE_S = 3.2;
const PAPER = "#f2ede1"; // the paper colour as encoded in the capture
const WORD_Y = 399;
const BAR = { x: 93, y: 128, w: 281, h: 6 };
const YES = { x: 202, y: 709, w: 171, h: 62 };
const TOTAL = 80;

type Sung = { lemma: string; at: number };

// The sung vocabulary words shown on the yes/no screen, in order (lyrics-2.json has the times;
// "want" is sung between really and lose but skipped, so each word stays up long enough).
const ON_SCREEN = ["unless", "really", "lose"];

/** ON_SCREEN words at their sung onsets inside the scene's first ~72 %, in scene frames. */
const useSungWords = (): Sung[] => {
  const { songFrame, dur } = useScene();
  const out: Sung[] = [];
  let after = -Infinity;
  for (const lemma of ON_SCREEN) {
    const w = lyrics.words.find((x) => x.lemma === lemma && x.start > after);
    if (!w) continue;
    after = w.start;
    const at = songFrame(w.start);
    if (at >= 10 && at <= dur * 0.72) out.push({ lemma, at });
  }
  return out;
};

const YesNo: React.FC<{ sung: Sung[]; lastTap: number }> = ({ sung, lastTap }) => {
  const { frame } = useScene();
  // A tap on «می‌شناسم» just before each sung word appears, and one for the last word.
  const taps = [...sung.map((w) => w.at - 4), lastTap];
  const answers = 1 + taps.filter((t) => frame >= t).length;
  const shownIdx = sung.filter((w) => frame >= w.at).length - 1;
  const word = shownIdx < 0 ? { lemma: "familiar", at: -100 } : sung[shownIdx];
  const appear = progress(frame, word.at, 5);
  const lastTapAt = [...taps].reverse().find((t) => frame >= t) ?? -100;
  const fillFrom = (Math.max(1, answers - 1) / TOTAL) * BAR.w;
  const fill = interpolate(progress(frame, lastTapAt, 6), [0, 1], [fillFrom, (answers / TOTAL) * BAR.w]);
  const press = interpolate(frame - lastTapAt, [0, 2, 7], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill>
      <Freeze frame={0}>
        <Footage clip={{ src: "clips/phone/placement-yesno.mp4", inS: BASE_S }} size={PHONE} />
      </Freeze>
      {/* counter + bar */}
      <div style={{ position: "absolute", left: 8, top: 118, width: BAR.x + BAR.w - 8 + 8, height: 24, backgroundColor: PAPER }} />
      <div
        dir="rtl"
        style={{ position: "absolute", left: 17, top: 117, fontFamily: FA, fontSize: 14, lineHeight: "24px", color: C.inkMuted }}
      >
        {faNum(answers)} از {faNum(TOTAL)}
      </div>
      <div
        style={{
          position: "absolute",
          left: BAR.x,
          top: BAR.y,
          width: BAR.w,
          height: BAR.h,
          borderRadius: 3,
          backgroundColor: "#e0d8c7",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", right: 0, top: 0, height: BAR.h, width: fill, borderRadius: 3, backgroundColor: C.tile }} />
      </div>
      {/* the word */}
      <div style={{ position: "absolute", left: 0, top: 388, width: PHONE.w, height: 78, backgroundColor: PAPER }} />
      <div
        dir="ltr"
        style={{
          position: "absolute",
          left: 0,
          top: WORD_Y,
          width: PHONE.w,
          textAlign: "center",
          fontFamily: EN,
          fontSize: 40,
          lineHeight: 1.2,
          color: C.ink,
          opacity: appear,
          transform: `translateY(${(1 - appear) * 8}px)`,
        }}
      >
        {word.lemma}
      </div>
      {/* «می‌شناسم» press */}
      <div
        style={{
          position: "absolute",
          left: YES.x,
          top: YES.y,
          width: YES.w,
          height: YES.h,
          borderRadius: 12,
          backgroundColor: C.tileSoft,
          opacity: press * 0.7,
          mixBlendMode: "multiply",
        }}
      />
      {taps.map((t, i) => (
        <TapRing key={i} at={t} x={YES.x + YES.w / 2} y={YES.y + YES.h / 2} />
      ))}
    </AbsoluteFill>
  );
};

export const Placement: React.FC = () => {
  const { frame, at, period, nearestBeat } = useScene();
  const sung = useSungWords();
  const lastWord = sung.length ? sung[sung.length - 1].at : at(0.45);
  // The last word stays ~2 beats, then its tap; the result screen follows on the next beat.
  const lastTap = lastWord + Math.max(30, Math.round(2 * period));
  const cut = Math.min(at(0.78), Math.max(at(0.35), nearestBeat(lastTap + 8)));
  const result: ClipSpec = { src: "clips/phone/placement-result.mp4", inS: 1.3 };
  const focus = useFocus(0, 16);

  const countFrom = cut + 6;
  const countLen = Math.max(2 * period, 36);
  const n = interpolate(frame, [countFrom, countFrom + countLen], [0, PLACEMENT_RESULT], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE,
  });

  return (
    <Split
      text={
        <>
          <Reveal at={at(0.04)}>
            <Kicker>آزمون تعیین سطح</Kicker>
          </Reveal>
          <Reveal at={at(0.1)}>
            <Title>چند واژه بلدید؟</Title>
          </Reveal>
          <Reveal at={at(0.22)}>
            <Lead>
              ۸۰ واژه با «می‌شناسم / نمی‌شناسم»، بعد چند پرسش چندگزینه‌ای. حدود چهار دقیقه.
            </Lead>
          </Reveal>
          <Reveal at={countFrom}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 22, marginBlockStart: 36 }}>
              <div style={{ fontFamily: FA, fontSize: 150, fontWeight: 600, color: C.tile, lineHeight: 1.2 }}>
                {faNum(Math.round(n / 50) * 50)}
              </div>
              <div style={{ fontFamily: FA, fontSize: 48, color: C.ink }}>واژه</div>
            </div>
            <div style={{ fontFamily: FA, fontSize: 30, color: C.inkMuted }}>اندازه‌ی تخمینی واژگان شما</div>
          </Reveal>
        </>
      }
      device={
        <div style={focus}>
          <Phone>
            <Sequence durationInFrames={cut} layout="none">
              <div style={{ position: "relative", width: PHONE.w, height: PHONE.h }}>
                <YesNo sung={sung} lastTap={lastTap} />
              </div>
            </Sequence>
            <Sequence from={cut} layout="none">
              <Footage clip={result} size={PHONE} />
            </Sequence>
          </Phone>
        </div>
      }
    />
  );
};
