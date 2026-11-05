/**
 * Answer chimes, synthesised with the Web Audio API: no files to download, nothing foreign.
 * Quiet (peak gain ≤ 0.07), short (< 0.5 s) and soft-edged, so they confirm rather than
 * celebrate. A no-op where Web Audio is missing or blocked.
 */

type Tone = { freq: number; at: number; length: number; gain?: number; type?: OscillatorType };

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    context ??= new Ctor();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return null;
  }
}

function play(tones: Tone[]) {
  const ctx = audio();
  if (!ctx) return;
  const out = ctx.createGain();
  out.gain.value = 1;
  out.connect(ctx.destination);
  const now = ctx.currentTime + 0.01;
  for (const { freq, at, length, gain = 0.06, type = "sine" } of tones) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const start = now + at;
    // Quick attack, exponential release: a bell, not a beep.
    env.gain.setValueAtTime(0.0001, start);
    env.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(env).connect(out);
    osc.start(start);
    osc.stop(start + length + 0.05);
  }
}

export const sfx = {
  /** Two rising notes (A5 → E6) with a faint octave shimmer. */
  correct: () =>
    play([
      { freq: 880, at: 0, length: 0.16 },
      { freq: 1318.5, at: 0.085, length: 0.32, gain: 0.07 },
      { freq: 2637, at: 0.085, length: 0.22, gain: 0.012 },
    ]),
  /** One low, muted falling pair: "not quite", never a buzzer. */
  wrong: () =>
    play([
      { freq: 246.9, at: 0, length: 0.2, gain: 0.05, type: "triangle" },
      { freq: 207.7, at: 0.11, length: 0.3, gain: 0.045, type: "triangle" },
    ]),
  /** A short major arpeggio for the end of an exam. */
  finish: () =>
    play([
      { freq: 523.3, at: 0, length: 0.22, gain: 0.05 },
      { freq: 659.3, at: 0.09, length: 0.22, gain: 0.05 },
      { freq: 784, at: 0.18, length: 0.26, gain: 0.05 },
      { freq: 1046.5, at: 0.27, length: 0.42, gain: 0.055 },
    ]),
};
