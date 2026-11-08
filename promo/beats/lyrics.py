"""When the singer sings a vocabulary word (faster-whisper, word level) → lyrics-<N>.json.

    uv run python lyrics.py [--track 2] [--model base.en] [--until 75]

The first run downloads the model from Hugging Face (base.en ≈ 145 MB) into the HF cache.
Only the part the promo uses is transcribed (`--until` seconds). Only words in the app's
vocabulary (data/build/words.json) are kept, as lemma + time + rank: the file never stores the
song's lyrics. The placement scene shows them on the yes/no screen as they are sung.
"""

import argparse
import json
from pathlib import Path

import librosa
from faster_whisper import WhisperModel

HERE = Path(__file__).parent
WORDS = HERE.parents[1] / "data" / "build" / "words.json"


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--track", type=int, default=2)
    p.add_argument("--model", default="base.en")
    p.add_argument("--until", type=float, default=75.0)
    args = p.parse_args()

    audio = HERE.parent / "public" / f"music-{args.track}.mp3"
    model = WhisperModel(args.model, device="cpu", compute_type="int8")
    # Decode with librosa (16 kHz mono): faster-whisper's PyAV call doesn't match the installed av.
    samples, _ = librosa.load(audio, sr=16000, mono=True, duration=args.until)
    segments, _ = model.transcribe(
        samples,
        language="en",
        word_timestamps=True,
        vad_filter=False,  # music: the VAD would drop sung parts
        condition_on_previous_text=False,
    )
    vocab = {w["lemma"].lower(): w for w in json.loads(WORDS.read_text(encoding="utf-8"))}
    words = []
    for seg in segments:
        for w in seg.words or []:
            hit = vocab.get(w.word.strip().strip(".,?!\"'").lower())
            if hit:
                words.append(
                    {"start": round(w.start, 3), "end": round(w.end, 3), "lemma": hit["lemma"],
                     "rank": hit["freq_rank"], "p": round(w.probability, 3)}
                )
    out = HERE / f"lyrics-{args.track}.json"
    out.write_text(
        json.dumps({"file": audio.name, "model": args.model, "until": args.until, "words": words}, ensure_ascii=False, indent=1),
        encoding="utf-8",
    )
    print(f"{len(words)} vocabulary words sung → {out.name}")


if __name__ == "__main__":
    main()
