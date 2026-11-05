"""Beat grid and sections of the promo music, so the Remotion scenes can snap to it (S12).

    cd promo/beats && uv run python analyze.py          # music-1.mp3 and music-2.mp3
    uv run python analyze.py ../public/music-2.mp3      # one file → beats-2.json

For each track: tempo (BPM), beat times, estimated downbeats (4/4 assumed: the beat phase with
the strongest accents), a per-beat accent (onset strength at the beat, 0–1), and section
boundaries. Sections come from a novelty curve: beat-synchronous features (onset strength,
loudness, MFCC timbre, chroma) → self-similarity matrix → Foote checkerboard kernel; peaks in
that curve, at least 4 bars apart, are snapped to the nearest downbeat. Output is written next
to this script as beats-<n>.json (all times in seconds).
"""
import json
import re
import sys
from pathlib import Path

import librosa
import numpy as np

HERE = Path(__file__).resolve().parent
DEFAULT_TRACKS = [HERE.parent / "public" / "music-1.mp3", HERE.parent / "public" / "music-2.mp3"]
SR = 22050
HOP = 512
BEATS_PER_BAR = 4
KERNEL_BEATS = 16        # checkerboard half-width: compare the 4 bars before/after each beat
MIN_SECTION_BEATS = 16   # sections are at least 4 bars long


def _zscore(x: np.ndarray) -> np.ndarray:
    return (x - x.mean(axis=1, keepdims=True)) / (x.std(axis=1, keepdims=True) + 1e-9)


def foote_novelty(features: np.ndarray, half: int) -> np.ndarray:
    """Novelty per beat: correlation of a Gaussian-tapered checkerboard kernel along the
    diagonal of the cosine self-similarity matrix of `features` (dims × beats)."""
    f = features / (np.linalg.norm(features, axis=0, keepdims=True) + 1e-9)
    ssm = f.T @ f
    n = ssm.shape[0]
    idx = np.arange(-half, half)
    sign = np.sign(idx + 0.5)
    taper = np.exp(-0.5 * ((idx + 0.5) / (half / 2)) ** 2)
    kernel = np.outer(sign, sign) * np.outer(taper, taper)
    padded = np.pad(ssm, half, mode="edge")
    novelty = np.array([np.sum(padded[i:i + 2 * half, i:i + 2 * half] * kernel) for i in range(n)])
    novelty = np.maximum(novelty, 0)
    return novelty / (novelty.max() + 1e-9)


def analyze(path: Path) -> dict:
    y, sr = librosa.load(path, sr=SR, mono=True)
    duration = len(y) / sr
    onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP)
    tempo, beat_frames = librosa.beat.beat_track(onset_envelope=onset_env, sr=sr, hop_length=HOP)
    tempo = float(np.atleast_1d(tempo)[0])
    beat_times = librosa.frames_to_time(beat_frames, sr=sr, hop_length=HOP)

    # Accent per beat (max onset strength within ±2 frames), normalised to 0–1.
    accent = np.array([onset_env[max(f - 2, 0):f + 3].max() for f in beat_frames])
    accent = accent / (accent.max() + 1e-9)

    # Downbeats: the bar phase whose beats carry the most accent.
    phase = int(np.argmax([accent[p::BEATS_PER_BAR].sum() for p in range(BEATS_PER_BAR)]))
    downbeat_idx = np.arange(phase, len(beat_frames), BEATS_PER_BAR)

    # Beat-synchronous features for the novelty curve.
    rms = librosa.feature.rms(y=y, hop_length=HOP)
    mfcc = librosa.feature.mfcc(y=y, sr=sr, hop_length=HOP, n_mfcc=13)
    chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=HOP)
    n_frames = min(onset_env.shape[-1], rms.shape[-1], mfcc.shape[-1], chroma.shape[-1])
    frame_feats = np.vstack([
        np.log1p(onset_env[None, :n_frames]),
        np.log1p(rms[:, :n_frames] * 100),
        mfcc[:, :n_frames],
        chroma[:, :n_frames],
    ])
    sync = librosa.util.sync(frame_feats, beat_frames[beat_frames < n_frames], aggregate=np.mean)
    sync = _zscore(sync)
    # Weight the onset-strength and loudness rows so energy changes dominate, as in a promo edit.
    sync[:2] *= 3.0
    novelty = foote_novelty(sync, KERNEL_BEATS // 2)

    # Peaks at least MIN_SECTION_BEATS apart and above the curve's median + a margin.
    peaks = librosa.util.peak_pick(
        novelty, pre_max=MIN_SECTION_BEATS // 2, post_max=MIN_SECTION_BEATS // 2,
        pre_avg=MIN_SECTION_BEATS, post_avg=MIN_SECTION_BEATS,
        delta=0.05, wait=MIN_SECTION_BEATS,
    )
    peaks = [p for p in peaks if novelty[p] >= np.median(novelty) + 0.1]
    # Novelty peaks land between beats of the sync grid: beat index p is a sync column, and
    # sync column k covers beats k..k+1, so the boundary is at beat p. Snap to the nearest downbeat.
    boundaries = sorted({int(downbeat_idx[np.argmin(np.abs(downbeat_idx - p))]) for p in peaks})
    boundaries = [b for b in boundaries if MIN_SECTION_BEATS // 2 <= b <= len(beat_times) - MIN_SECTION_BEATS // 2]
    cleaned: list[int] = []
    for b in boundaries:
        if not cleaned or b - cleaned[-1] >= MIN_SECTION_BEATS:
            cleaned.append(b)

    loud = librosa.feature.rms(y=y, hop_length=HOP)[0]
    loud_times = librosa.frames_to_time(np.arange(len(loud)), sr=sr, hop_length=HOP)
    edges = [0.0] + [float(beat_times[b]) for b in cleaned] + [duration]
    edge_beats = [0] + cleaned + [len(beat_times)]
    sections = []
    for i in range(len(edges) - 1):
        mask = (loud_times >= edges[i]) & (loud_times < edges[i + 1])
        sections.append({
            "start": round(edges[i], 3),
            "end": round(edges[i + 1], 3),
            "start_beat": edge_beats[i],
            "beats": edge_beats[i + 1] - edge_beats[i],
            "energy": float(loud[mask].mean()) if mask.any() else 0.0,
        })
    top = max(s["energy"] for s in sections) or 1.0
    for s in sections:
        s["energy"] = round(s["energy"] / top, 3)  # relative loudness, loudest section = 1

    return {
        "file": path.name,
        "duration": round(duration, 3),
        "tempo": round(tempo, 2),
        "beat_period": round(60 / tempo, 4),
        "beats_per_bar": BEATS_PER_BAR,
        "beats": [round(float(t), 3) for t in beat_times],
        "accent": [round(float(a), 3) for a in accent],
        "downbeats": [round(float(beat_times[i]), 3) for i in downbeat_idx],
        "sections": sections,
        "novelty": [round(float(v), 3) for v in novelty],
        "method": "librosa beat_track on onset strength; Foote novelty on beat-synced "
                  "onset/RMS/MFCC/chroma SSM; boundaries snapped to downbeats (4/4 assumed)",
    }


def main() -> None:
    tracks = [Path(a).resolve() for a in sys.argv[1:]] or DEFAULT_TRACKS
    for track in tracks:
        n = re.search(r"(\d+)", track.stem)
        out = HERE / f"beats-{n.group(1) if n else track.stem}.json"
        result = analyze(track)
        out.write_text(json.dumps(result, indent=2), encoding="utf-8")
        first = ", ".join(f"{t:.2f}" for t in result["beats"][:16])
        print(f"{track.name}: {result['tempo']:.1f} BPM, {len(result['beats'])} beats, "
              f"{result['duration']:.1f} s → {out.name}")
        print(f"  first 16 beats (s): {first}")
        print("  sections: " + ", ".join(f"{s['start']:.1f}–{s['end']:.1f} s ({s['beats']} beats, "
                                         f"energy {s['energy']:.2f})" for s in result["sections"]))


if __name__ == "__main__":
    main()
