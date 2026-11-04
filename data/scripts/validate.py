"""Check data/build/*.json, print coverage, write data/build/missing.txt. Exit 1 on failure."""
import json
import re
import sys
from collections import Counter

from build_words import CURATED_FIELDS, excluded, read_banks
from fa import ZWNJ
from fetch import BUILD, DATA, SOURCES
from schema import Word


def curated_errors(banks: dict) -> tuple[list[str], int]:
    """Problems in data/curated/504_lesson_XX.json (wrong lesson, missing field, bad Persian)."""
    errors, n = [], 0
    for f in sorted((DATA / "curated").glob("504_lesson_*.json")):
        lesson = int(f.stem.rsplit("_", 1)[1])
        for e in json.loads(f.read_text("utf-8")):
            n += 1
            lemma = e.get("lemma", "?")
            where = f"{f.name} {lemma}:"
            if not any(b.slug == "504" and b.lesson == lesson for b in banks.get(lemma, [])):
                errors.append(f"{where} not a lesson-{lesson} 504 word")
            if missing := [k for k in CURATED_FIELDS if not e.get(k) and not (k == "family" and k in e)]:
                errors.append(f"{where} missing {missing}")
            stem = lemma[:-1] if len(lemma) > 4 and lemma[-1] in "ey" else lemma
            forms = [stem, *e.get("family", [])]
            if not any(re.search(rf"\b{re.escape(x)}", e.get("example_en", ""), re.I) for x in forms):
                errors.append(f"{where} example_en doesn't use the word")
            for text in [*e.get("fa_meanings", []), e.get("example_fa", "")]:
                if re.search(r"[A-Za-zيكة]", text):
                    errors.append(f"{where} Latin or Arabic letters in «{text}»")
                if re.search(rf"(?<!\S)(ن?می) |{ZWNJ}{{2}}| {ZWNJ}|{ZWNJ} | (ها|های|تر|ترین)(?!\S)", text):
                    errors.append(f"{where} ZWNJ/spacing in «{text}»")
    return errors, n


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    banks, _ = read_banks()
    words = [Word(**w) for w in json.loads((BUILD / "words.json").read_text("utf-8"))]
    by_lemma = {w.lemma: w for w in words}
    in_bank = lambda slug: [b for w in words for b in w.banks if b.slug == slug]  # noqa: E731

    src504 = Counter(b.lesson for bs in banks.values() for b in bs if b.slug == "504")
    errors = [msg for ok, msg in [
        (len(by_lemma) == len(words), "duplicate lemmas in words.json"),
        (sum(src504.values()) == 504 and len(src504) == 42 and set(src504.values()) == {12},
         f"504 source is not 42 lessons × 12: {dict(src504)}"),
        (len((SOURCES / "NGSL_12_stats.csv").read_text("utf-8-sig").splitlines()) - 1 == 2809,
         "NGSL source ≠ 2,809"),
        (not {w.lemma for w in words if all(b.slug == "ngsl" for b in w.banks)} & excluded(),
         "an excluded grammar word is in words.json"),
        (len(in_bank("504")) == 504, f"504 bank in words.json has {len(in_bank('504'))} words"),
        (all((DATA / "build" / w.audio_url.lstrip("/")).exists() for w in words if w.audio_url),
         "audio_url points to a missing file"),
        (len(set(json.loads((BUILD / "pseudowords.json").read_text("utf-8")))) == 60, "need 60 pseudowords"),
        (not set(json.loads((BUILD / "pseudowords.json").read_text("utf-8"))) & set(banks),
         "a pseudoword is a real bank word"),
    ] if not ok]
    cur_errors, n_curated = curated_errors(banks)
    errors += cur_errors

    missing = []
    for lemma in sorted(banks):
        w = by_lemma.get(lemma)
        gaps = [k for k, ok in [("fa", w), ("ipa", w and w.ipa), ("audio", w and w.audio_url),
                                 ("pos", w and w.pos != "unknown")] if not ok]
        if gaps:
            missing.append(f"{lemma}\t{','.join(gaps)}")
    (BUILD / "missing.txt").write_text("\n".join(missing) + "\n", "utf-8")

    n = len(banks)
    pct = lambda k: 100 * sum(1 for w in words if k(w)) / n  # noqa: E731
    print(f"words: {len(words)} of {n} lemmas (NGSL {len(in_bank('ngsl'))}, 504 {len(in_bank('504'))})")
    print(f"≥1 Persian meaning: {pct(lambda w: True):.1f}%")
    print(f"IPA:                {pct(lambda w: w.ipa):.1f}%")
    print(f"audio:              {pct(lambda w: w.audio_url):.1f}%")
    print(f"part of speech:     {pct(lambda w: w.pos != 'unknown'):.1f}%")
    print(f"curated 504 entries: {n_curated} of 504")
    print(f"missing.txt: {len(missing)} lemmas with a gap")
    for e in errors:
        print("FAIL:", e)
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
