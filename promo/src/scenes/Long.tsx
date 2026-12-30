// The six scenes that only the long cut (track 3) has.
import React from "react";
import { AbsoluteFill, Freeze, interpolate, Sequence } from "remotion";
import words from "../../../data/build/words.json";
import { C, EN, FA, faNum } from "../theme";
import { FPS } from "../timeline";
import { AppWindow, EASE, En, Footage, Kicker, Lead, Phone, progress, Reveal, Split, Title, useFocus, useScene } from "../ui/kit";

const PHONE = { w: 390, h: 844 };
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Centred heading for the full-width scenes. */
const Head: React.FC<{ kicker: string; title: string; lead: string }> = ({ kicker, title, lead }) => {
  const { at } = useScene();
  return (
    <AbsoluteFill dir="rtl" style={{ paddingInline: 150, paddingBlockStart: 80 }}>
      <Reveal at={at(0.02)}><Kicker>{kicker}</Kicker></Reveal>
      <Reveal at={at(0.05)}><Title size={64}>{title}</Title></Reveal>
      <Reveal at={at(0.12)}><Lead>{lead}</Lead></Reveal>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- placement, stage 2 */

const MC_S = 6.8;
const PATH = [3, 4, 5, 4, 5]; // one band up after a right answer, one down after a wrong one

export const Adaptive: React.FC = () => {
  const { frame, dur, at } = useScene();
  const hold = Math.max(0, dur - Math.floor(MC_S * FPS)); // first frame waits if the scene is longer
  const clip = { src: "clips/phone/placement-mc.mp4", inS: 0 };
  const steps = PATH.map((_, i) => at(0.3 + i * 0.14));
  const now = Math.max(0, steps.filter((s) => frame >= s).length - 1);
  const pos = now === 0 ? PATH[0] : interpolate(progress(frame, steps[now], 9), [0, 1], [PATH[now - 1], PATH[now]]);
  return (
    <Split
      text={
        <>
          <Reveal at={at(0.03)}><Kicker>مرحله‌ی دوم آزمون</Kicker></Reveal>
          <Reveal at={at(0.07)}><Title>پرسش‌ها با شما تنظیم می‌شوند</Title></Reveal>
          <Reveal at={at(0.16)}><Lead>پاسخ درست: واژه‌ی کمیاب‌تر. پاسخ نادرست: واژه‌ی پرکاربردتر.</Lead></Reveal>
          <Reveal at={at(0.24)}>
            <div dir="ltr" style={{ position: "relative", display: "flex", alignItems: "flex-end", gap: 14, height: 190, marginBlockStart: 50 }}>
              {[1, 2, 3, 4, 5, 6, 7].map((b) => (
                <div key={b} style={{ width: 76, height: 40 + b * 18, borderRadius: 10, backgroundColor: C.tile, opacity: 0.18 + 0.82 * Math.max(0, 1 - Math.abs(pos - b)) }} />
              ))}
            </div>
            <div style={{ display: "flex", flexDirection: "row-reverse", justifyContent: "space-between", width: 616, marginInlineStart: "auto", fontFamily: FA, fontSize: 26, color: C.inkMuted, marginBlockStart: 12 }}>
              <span>پرکاربرد</span><span>کمیاب</span>
            </div>
          </Reveal>
        </>
      }
      device={
        <div style={useFocus(0, 16)}>
          <Phone>
            {hold > 0 && <Sequence durationInFrames={hold} layout="none"><Freeze frame={0}><Footage clip={clip} size={PHONE} /></Freeze></Sequence>}
            <Sequence from={hold} layout="none"><Footage clip={clip} size={PHONE} /></Sequence>
          </Phone>
        </div>
      }
    />
  );
};

/* ---------------------------------------------------------------- rating buttons */

const RATINGS: [string, string, string][] = [
  ["دوباره", "یادم نبود؛ همین جلسه برمی‌گردد", C.pomegranate],
  ["سخت", "یادم آمد، اما به‌زحمت", C.saffronInk],
  ["خوب", "یادم بود", C.tile],
  ["آسان", "بی‌درنگ یادم آمد", C.tile],
];

export const Rating: React.FC = () => {
  const { dur, at } = useScene();
  const inS = Math.max(14.95, 24.1 - dur / FPS);
  return (
    <Split
      text={
        <>
          <Reveal at={at(0.03)}><Kicker>جلسه‌ی مرور</Kicker></Reveal>
          <Reveal at={at(0.08)}><Title>فقط بگویید چقدر یادتان بود</Title></Reveal>
          <div style={{ marginBlockStart: 36, display: "flex", flexDirection: "column", gap: 20 }}>
            {RATINGS.map(([name, note, color], i) => (
              <Reveal key={name} at={at(0.2 + i * 0.13)}>
                <div style={{ display: "flex", alignItems: "center", gap: 26, fontFamily: FA }}>
                  <div style={{ width: 150, textAlign: "center", padding: "10px 0", borderRadius: 14, border: `2.5px solid ${color}`, color, fontSize: 34, fontWeight: 600 }}>{name}</div>
                  <div style={{ fontSize: 32, color: C.ink }}>{note}</div>
                </div>
              </Reveal>
            ))}
          </div>
        </>
      }
      device={
        <div style={useFocus(0, 16)}>
          <Phone><Footage clip={{ src: "clips/phone/study.mp4", inS }} size={PHONE} /></Phone>
        </div>
      }
    />
  );
};

/* ---------------------------------------------------------------- forgetting curve */

// FSRS-6's curve shape, for illustration: R = 90% when t = S. Example stabilities in days.
const DECAY = 0.1542;
const R = (t: number, s: number) => (1 + (0.9 ** (-1 / DECAY) - 1) * (t / s)) ** -DECAY;
const GAPS = [4, 10, 22, 45];
const TOTAL = GAPS.reduce((a, b) => a + b, 0);
const BOX = { x: 210, y: 440, w: 1500, h: 480 };
const px = (day: number) => BOX.x + (day / TOTAL) * BOX.w;
const py = (r: number) => BOX.y + ((1 - r) / 0.4) * BOX.h;
const STARTS = GAPS.map((_, i) => GAPS.slice(0, i).reduce((a, b) => a + b, 0));
const SAW = GAPS.map((s, i) => Array.from({ length: 41 }, (_, k) => `${i || k ? "L" : "M"} ${px(STARTS[i] + (s * k) / 40)} ${py(R((s * k) / 40, s))}`).join(" ")).join(" ");
const LOST = Array.from({ length: 121 }, (_, k) => `${k ? "L" : "M"} ${px((TOTAL * k) / 120)} ${py(R((TOTAL * k) / 120, GAPS[0]))}`).join(" ");

export const Curve: React.FC = () => {
  const { frame, at } = useScene();
  const lost = progress(frame, at(0.16), 45);
  const day = interpolate(frame, [at(0.36), at(0.86)], [0, TOTAL], clamp);
  return (
    <AbsoluteFill>
      <Head kicker="الگوریتم FSRS" title="هر مرور، فراموشی را کندتر می‌کند" lead="مرور بعدی وقتی می‌رسد که احتمال یادآوری به ۹۰٪ رسیده باشد." />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs><clipPath id="saw"><rect x={0} y={0} width={px(day)} height={1080} /></clipPath></defs>
        <line x1={BOX.x} x2={BOX.x + BOX.w} y1={BOX.y + BOX.h} y2={BOX.y + BOX.h} stroke={C.ink} strokeWidth={2} />
        <line x1={BOX.x} x2={BOX.x + BOX.w} y1={py(0.9)} y2={py(0.9)} stroke={C.saffron} strokeWidth={2.5} strokeDasharray="10 9" />
        <path d={LOST} fill="none" stroke={C.pomegranate} strokeWidth={4} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - lost} opacity={0.75} />
        <path d={SAW} fill="none" stroke={C.tile} strokeWidth={6} strokeLinejoin="round" clipPath="url(#saw)" />
        {STARTS.map((d) => day >= d && day > 0 && <circle key={d} cx={px(d)} cy={py(1)} r={11} fill={C.tile} />)}
      </svg>
      <div style={{ position: "absolute", left: 90, top: py(0.9) - 24, fontFamily: FA, fontSize: 32, color: C.saffronInk }}>۹۰٪</div>
      <div dir="rtl" style={{ position: "absolute", left: px(38), top: py(0.79), fontFamily: FA, fontSize: 34, color: C.pomegranate, opacity: lost }}>بدون مرور</div>
      {GAPS.map((g, i) => i > 0 && (
        <div key={g} dir="rtl" style={{ position: "absolute", left: px(STARTS[i]), width: (g / TOTAL) * BOX.w, top: BOX.y + BOX.h + 14, textAlign: "center", fontFamily: FA, fontSize: 32, color: C.ink, opacity: progress(day, STARTS[i], 4) }}>
          {faNum(g)} روز
        </div>
      ))}
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- dashboard */

const DASH = { x: 540, y: 0, w: 750, h: 690 }; // the content column

export const Progress: React.FC = () => {
  const { dur, at } = useScene();
  const inS = Math.max(0, Math.min(0.9, 11.1 - dur / FPS)); // stop before the theme switch
  const lines = ["روند اندازه‌ی واژگان", "روزهای پیاپی، با تقویم شمسی", "پیشرفت در هر بانک واژه"];
  return (
    <Split
      textWidth={600}
      text={
        <>
          <Reveal at={at(0.03)}><Kicker>داشبورد</Kicker></Reveal>
          <Reveal at={at(0.07)}><Title>پیشرفتی که دیده می‌شود</Title></Reveal>
          <div style={{ marginBlockStart: 36 }}>
            {lines.map((l, i) => (
              <Reveal key={l} at={at(0.2 + i * 0.17)}>
                <div style={{ fontFamily: FA, fontSize: 38, color: C.ink, lineHeight: 1.5, marginBlockEnd: 24, paddingInlineStart: 24, borderInlineStart: `5px solid ${C.saffron}` }}>{l}</div>
              </Reveal>
            ))}
          </div>
        </>
      }
      device={
        <div style={useFocus(0, 16)}>
          <AppWindow width={DASH.w * 1.2}>
            <Footage clip={{ src: "clips/desktop/dashboard.mp4", inS }} size={{ w: 1920, h: 1080 }} crop={DASH} scale={1.2} />
          </AppWindow>
        </div>
      }
    />
  );
};

/* ---------------------------------------------------------------- word data */

const LIST = words as { lemma: string; audio_url: string | null; banks: { slug: string }[] }[];
const COUNTS: [number, string][] = [
  [LIST.length, "واژه‌ی پرکاربرد و پایه"],
  [LIST.filter((w) => w.banks.some((b) => b.slug === "504")).length, "واژه‌ی بازبینی‌شده، با مثال اختصاصی"],
  [LIST.filter((w) => w.audio_url).length, "فایل تلفظ، روی سرور خودمان"],
];
const GRID = LIST.filter((w) => w.banks.some((b) => b.slug === "504")).slice(0, 110);

export const Data: React.FC = () => {
  const { frame, dur, at, period } = useScene();
  return (
    <AbsoluteFill>
      <div dir="ltr" style={{ position: "absolute", top: 720, left: -60, width: 2200, display: "flex", flexWrap: "wrap", gap: "12px 40px", height: 330, overflow: "hidden", fontFamily: EN, fontSize: 40, color: C.tile, transform: `translateX(${interpolate(frame, [0, dur], [0, -90])}px)` }}>
        {GRID.map((w, i) => <span key={w.lemma} style={{ opacity: 0.38 * progress(frame, 10 + i, 14) }}>{w.lemma}</span>)}
      </div>
      <Head kicker="بانک واژه" title="از ۵۰۴ تا پرکاربردترین واژه‌ها" lead="معنی فارسی، تعریف انگلیسی، تلفظ و هم‌خانواده‌ها." />
      <div dir="rtl" style={{ position: "absolute", top: 410, insetInline: 150, display: "flex", gap: 50 }}>
        {COUNTS.map(([n, label], i) => {
          const from = at(0.2 + i * 0.16);
          const v = interpolate(frame, [from, from + 2 * period], [0, n], { ...clamp, easing: EASE });
          return (
            <Reveal key={label} at={from} style={{ flex: 1 }}>
              <div style={{ fontFamily: FA, fontSize: 120, fontWeight: 600, color: C.tile, lineHeight: 1.3 }}>{faNum(v)}</div>
              <div style={{ fontFamily: FA, fontSize: 32, color: C.ink }}>{label}</div>
            </Reveal>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ---------------------------------------------------------------- lost reply, retried once */

const Y = 640;
const A = 560; // server box centre
const B = 1360; // phone box centre

export const Reliable: React.FC = () => {
  const { frame, at } = useScene();
  const go = (a: number, b: number) => interpolate(frame, [at(a), at(b)], [0, 1], clamp);
  const send = go(0.24, 0.36);
  const lost = go(0.4, 0.48);
  const retry = go(0.6, 0.72);
  const reply = go(0.76, 0.88);
  const dot = (p: number, from: number, to: number, y: number, color: string) =>
    p > 0 && p < 1 && <circle cx={interpolate(p, [0, 1], [from, to])} cy={y} r={14} fill={color} />;
  const x = progress(frame, at(0.48), 8);
  const mid = (A + B) / 2;
  const boxes: [number, string, string][] = [[B, "گوشی شما", "پاسخ: «خوب»"], [A, "سرور", "ثبت مرور"]];
  const captions: [number, number | undefined, string][] = [
    [0.24, 0.46, "پاسخ شما فرستاده می‌شود."],
    [0.48, 0.6, "اینترنت قطع شد و تأیید سرور نرسید."],
    [0.62, undefined, "دوباره می‌فرستد؛ سرور همان شناسه را می‌شناسد و مرور را فقط یک بار می‌شمارد."],
  ];
  return (
    <AbsoluteFill>
      <Head kicker="اینترنت ناپایدار" title="هر پاسخ، دقیقاً یک بار ثبت می‌شود" lead="هر پاسخ شناسه‌ی خودش را دارد." />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <g opacity={progress(frame, at(0.14), 12)}>
          {[Y - 30, Y + 30].map((y) => <line key={y} x1={A + 190} x2={B - 190} y1={y} y2={y} stroke={C.line} strokeWidth={3} />)}
        </g>
        {dot(send, B - 190, A + 190, Y - 30, C.saffron)}
        {dot(lost, A + 190, mid, Y + 30, C.tile)}
        {dot(retry, B - 190, A + 190, Y - 30, C.saffron)}
        {dot(reply, A + 190, B - 190, Y + 30, C.tile)}
        <g stroke={C.pomegranate} strokeWidth={7} strokeLinecap="round" opacity={x * (1 - progress(frame, at(0.62), 8))}>
          <line x1={mid - 20} x2={mid + 20} y1={Y + 10} y2={Y + 50} /><line x1={mid + 20} x2={mid - 20} y1={Y + 10} y2={Y + 50} />
        </g>
      </svg>
      {boxes.map(([cx, name, note], i) => (
        <Reveal key={name} at={at(0.14)} style={{ position: "absolute", left: cx - 180, top: Y - 110, width: 360, height: 220 }}>
          <div dir="rtl" style={{ height: "100%", borderRadius: 22, backgroundColor: C.surface, border: `2.5px solid ${i ? C.tile : C.ink}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: FA }}>
            <div style={{ fontSize: 44, fontWeight: 600, color: C.ink }}>{name}</div>
            <div style={{ fontSize: 30, color: C.inkMuted }}>{note}{i === 1 && <> × <En>{faNum(send >= 1 ? 1 : 0)}</En></>}</div>
          </div>
        </Reveal>
      ))}
      {captions.map(([from, to, text]) => (
        <Reveal key={text} at={at(from)} out={to === undefined ? undefined : at(to)} style={{ position: "absolute", insetInline: 0, top: 850, textAlign: "center" }}>
          <div dir="rtl" style={{ fontFamily: FA, fontSize: 40, color: C.ink }}>{text}</div>
        </Reveal>
      ))}
    </AbsoluteFill>
  );
};
