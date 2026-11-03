/**
 * Pronunciation (F8): our own mp3 (downloaded at build time, served by us), else the browser's
 * en-US speech synthesis. Never throws.
 */
export function canSpeak(audioUrl: string | null | undefined): boolean {
  return Boolean(audioUrl) || (typeof window !== "undefined" && "speechSynthesis" in window);
}

let current: HTMLAudioElement | null = null;

export function pronounce(text: string, audioUrl: string | null | undefined) {
  current?.pause();
  if (!audioUrl) return speak(text);
  current = new Audio(audioUrl);
  current.play().catch((error: unknown) => {
    // A blocked autoplay is not a missing file; only fall back when the file can't play.
    if (!(error instanceof DOMException && error.name === "NotAllowedError")) speak(text);
  });
}

function speak(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 0.9;
  const voice = synth.getVoices().find((v) => v.lang.replace("_", "-") === "en-US");
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
}
