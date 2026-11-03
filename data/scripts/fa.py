"""Persian meanings from VahidN/EnglishToPersianDictionaries, normalised."""
import json
import re
from pathlib import Path

ZWNJ = "\u200c"
NON_JOINERS = "اآأإدذرزژوؤ"
# essential-english-words-2 is near last: one noisy comma-joined string per word (typos, stray senses);
# generic-13 is a last resort (stray ZWNJs) that covers modern words like website/blog
PRIORITY = ["essential-english-words", "learn-english", "generic-10", "generic-14", "generic-9",
            "generic-16", "essential-english-words-2", "generic-13"]
_CHARS = str.maketrans({"ي": "ی", "ى": "ی", "ك": "ک", "\u0640": None, "\u200e": None, "\u200f": None})


def normalise(s: str) -> str:
    s = re.sub(r"\s+", " ", s.translate(_CHARS))
    s = re.sub(ZWNJ + "+", ZWNJ, s)
    s = re.sub(f" {ZWNJ}|{ZWNJ} ", " ", s)
    s = re.sub(f"(?<=[{NON_JOINERS}]){ZWNJ}", "", s)  # no-op after a non-joining letter
    s = re.sub(r"(?<!\S)(ن?می) (?=[آ-ی])", r"\1" + ZWNJ, s)  # می شود → می\u200cشود
    return s.strip(" " + ZWNJ)


def split(meaning: str) -> list[str]:
    """One raw dictionary string → clean candidate meanings."""
    out = []
    meaning = re.sub(r"\([^)]*\)|(?<!\S)م\. ?م\.", "", meaning)  # drop notes and the «م. م.» marker
    for part in re.split(r"[،,;؛.]", meaning):
        part = normalise(part.strip(" :-"))
        whole = len(part) > 1 or part == meaning.strip()  # 1 letter: «و» yes, «ج.» from «ج. ش.» no
        if part and whole and len(part) <= 40 and not re.search(r"[A-Za-z]", part):
            out.append(part)
    return out


def load(path: Path) -> dict[str, list[str]]:
    """One dictionary folder → {lowercase English word: raw meanings}."""
    index: dict[str, list[str]] = {}
    for f in sorted(path.glob("*.json")):
        for e in json.loads(f.read_text("utf-8-sig"))["Words"]:
            index.setdefault(e["EnglishWord"].strip().lower(), []).extend(e["Meanings"])
    return index


class Lookup:
    def __init__(self, e2p: Path):
        self.dicts = [load(e2p / "Dictionaries" / name) for name in PRIORITY]

    def meanings(self, lemma: str, limit: int = 3) -> list[str]:
        out = self._meanings(lemma, limit)
        if not out and lemma.endswith("ing"):  # whirling → whirl / whirle
            out = self._meanings(lemma[:-3], limit) or self._meanings(lemma[:-3] + "e", limit)
        return out

    def _meanings(self, lemma: str, limit: int) -> list[str]:
        seen, out = set(), []
        for d in self.dicts:
            for raw in d.get(lemma, []):
                for m in split(raw):
                    key = re.sub(f"[ {ZWNJ}]", "", m)
                    if key not in seen:
                        seen.add(key)
                        out.append(m)
                        if len(out) == limit:
                            return out
        return out


def all_keys(e2p: Path) -> set[str]:
    """Every English headword in every VahidN dictionary (for pseudoword checks)."""
    return {k for d in sorted((e2p / "Dictionaries").iterdir()) if d.is_dir() for k in load(d)}
