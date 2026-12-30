import beats1 from "../beats/beats-1.json";
import beats2 from "../beats/beats-2.json";

export const FPS = 30;
export const FADE_IN_S = 1.5;
export const FADE_OUT_S = 3;

type Section = { start: number; end: number };
type BeatsFile = {
  duration: number;
  beats: number[];
  downbeats: number[];
  sections: Section[];
};

export type TrackNo = 1 | 2 | 3;

/** PLAN Part 6 scene order and nominal lengths (seconds, 72 s total). */
export const SCENES = [
  { id: "ink", nominal: 6 },
  { id: "problem", nominal: 8 },
  { id: "placement", nominal: 10 },
  { id: "cards", nominal: 12 },
  { id: "memory", nominal: 12 },
  { id: "everywhere", nominal: 8 },
  { id: "hood", nominal: 8 },
  { id: "cta", nominal: 8 },
] as const;

/**
 * The long cut (2:15): the same story with six more scenes (scenes/Long.tsx). Its first three
 * scenes keep their lengths, so the sung words still land on the placement scene.
 */
export const LONG_SCENES = [
  { id: "ink", nominal: 6 },
  { id: "problem", nominal: 8 },
  { id: "placement", nominal: 10 },
  { id: "adaptive", nominal: 8 },
  { id: "cards", nominal: 11.3 },
  { id: "rating", nominal: 7.5 },
  { id: "curve", nominal: 13 },
  { id: "memory", nominal: 13 },
  { id: "progress", nominal: 10 },
  { id: "data", nominal: 11 },
  { id: "everywhere", nominal: 8 },
  { id: "reliable", nominal: 11 },
  { id: "hood", nominal: 10.5 },
  { id: "cta", nominal: 8 },
] as const;
export type SceneId = (typeof LONG_SCENES)[number]["id"];

const TRACKS: Record<TrackNo, { music: string; beats: BeatsFile; endSec?: number; startSec?: number; long?: boolean }> = {
  // music-1 has its own ending: silent from 59.95 s, so the video is the whole song (60 s).
  1: { music: "music-1.mp3", beats: beats1, endSec: 60 },
  // music-2 starts at the downbeat 13.3 s into the song, so the first sung verse falls on the
  // placement scene's yes/no taps (lyrics-2.json). Set 0 to start at the very beginning.
  2: { music: "music-2.mp3", beats: beats2, startSec: 13.305 },
  // The long cut: same start, ends on the section boundary 148.631 s into the song.
  3: { music: "music-2.mp3", beats: beats2, startSec: 13.305, endSec: 135.326, long: true },
};

/** The beat file as seen from `start` seconds into the song. */
const shift = (b: BeatsFile, start: number): BeatsFile => {
  const s = (ts: number[]) => ts.map((t) => +(t - start).toFixed(3)).filter((t) => t >= 0);
  return {
    duration: b.duration - start,
    beats: s(b.beats),
    downbeats: s(b.downbeats),
    sections: b.sections
      .map((x) => ({ start: x.start - start, end: x.end - start }))
      .filter((x) => x.end > 0)
      .map((x) => ({ ...x, start: Math.max(0, x.start) })),
  };
};

const MIN_LEN = 60;
const MAX_LEN = 75;
const TARGET_LEN = 72;
const MIN_SCENE_S = 3.5;

/** End on the section boundary (a musical phrase) in 60–75 s closest to 72 s, else a downbeat. */
const pickEnd = (b: BeatsFile): number => {
  const inRange = (t: number) => t >= MIN_LEN && t <= Math.min(MAX_LEN, b.duration);
  const closest = (ts: number[]) =>
    ts.filter(inRange).sort((x, y) => Math.abs(x - TARGET_LEN) - Math.abs(y - TARGET_LEN))[0];
  return (
    closest(b.sections.map((s) => s.start)) ??
    closest(b.downbeats) ??
    Math.min(b.duration, TARGET_LEN)
  );
};

export type SceneSlot = { id: SceneId; from: number; dur: number };
export type Timeline = {
  track: TrackNo;
  music: string;
  /** Where in the song the video starts (s). */
  musicStart: number;
  endSec: number;
  totalFrames: number;
  scenes: SceneSlot[];
  /** Absolute frame of every beat / downbeat inside the video. */
  beats: number[];
  downbeats: number[];
};

const toFrame = (t: number) => Math.round(t * FPS);

/**
 * Scale the nominal 72 s storyboard to the track's length, then move every cut to the
 * nearest downbeat (keeping each scene ≥ 3.5 s). Both renders get the same story, each
 * cut lands on its own music.
 */
export const buildTimeline = (track: TrackNo): Timeline => {
  const cfg = TRACKS[track];
  const story: readonly { id: SceneId; nominal: number }[] = cfg.long ? LONG_SCENES : SCENES;
  const musicStart = cfg.startSec ?? 0;
  const b = shift(cfg.beats, musicStart);
  const endSec = cfg.endSec ?? pickEnd(b);
  const nominalTotal = story.reduce((s, x) => s + x.nominal, 0);
  const scale = endSec / nominalTotal;

  const cuts: number[] = [0];
  let acc = 0;
  for (let i = 0; i < story.length - 1; i++) {
    acc += story[i].nominal;
    const target = acc * scale;
    const prev = cuts[cuts.length - 1];
    const scenesLeft = story.length - 1 - i;
    const ok = b.downbeats.filter(
      (d) => d >= prev + MIN_SCENE_S && d <= endSec - scenesLeft * MIN_SCENE_S,
    );
    const snapped = ok.length
      ? ok.reduce((best, d) => (Math.abs(d - target) < Math.abs(best - target) ? d : best))
      : target;
    cuts.push(snapped);
  }
  cuts.push(endSec);

  const frames = cuts.map(toFrame);
  const scenes = story.map((s, i) => ({
    id: s.id,
    from: frames[i],
    dur: frames[i + 1] - frames[i],
  }));
  const totalFrames = frames[frames.length - 1];
  const within = (ts: number[]) => ts.map(toFrame).filter((f) => f >= 0 && f < totalFrames);

  return {
    track,
    music: cfg.music,
    musicStart,
    endSec,
    totalFrames,
    scenes,
    beats: within(b.beats),
    downbeats: within(b.downbeats),
  };
};
