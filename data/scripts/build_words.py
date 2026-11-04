"""Build data/build/words.json (+ audio/, pseudowords.json) from data/sources/. Rerun = from cache."""
import csv
import json
import re
import sys

from wordfreq import top_n_list

import fetch
import make_pseudowords
from fa import Lookup
from schema import Bank, Word

NGSL_LEVEL = 400  # 2,809 words → 7 levels (last one has 409)


def excluded() -> set[str]:
    """Basic grammar words from data/curated/exclude.txt."""
    text = (fetch.DATA / "curated" / "exclude.txt").read_text("utf-8")
    return {w for line in text.splitlines() if not line.startswith("#") for w in line.split()}


def read_banks() -> tuple[dict[str, list[Bank]], dict[str, list[str]]]:
    """{lemma: banks} for NGSL + 504, and NGSL inflected forms {lemma: forms}."""
    banks: dict[str, list[Bank]] = {}
    with open(fetch.SOURCES / "NGSL_12_stats.csv", encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            rank = int(row["SFI Rank"])
            level = min(7, (rank - 1) // NGSL_LEVEL + 1)
            banks.setdefault(row["Lemma"].strip().lower(), []).append(
                Bank(slug="ngsl", lesson=level, position=rank - (level - 1) * NGSL_LEVEL))
    lines = (fetch.SOURCES / "504_words.txt").read_text("utf-8").split()
    for i, w in enumerate(x.strip('"').lower() for x in lines):
        banks.setdefault(w, []).append(Bank(slug="504", lesson=i // 12 + 1, position=i % 12 + 1))
    for w in excluded() & banks.keys():
        if all(b.slug == "ngsl" for b in banks[w]):  # 504 words always stay
            del banks[w]
    forms: dict[str, list[str]] = {}
    with open(fetch.SOURCES / "NGSL_12_lemmatized_for_teaching.csv", encoding="utf-8-sig") as f:
        for row in csv.reader(f):
            if row and not row[0].startswith("#"):
                head = row[0].strip().lower()
                fam = forms.setdefault(head, [])
                fam += [x.strip().lower() for x in row[1:] if x.strip() and x.strip().lower() not in fam]
    return banks, forms


CURATED_FIELDS = ("pos", "fa_meanings", "en_definition", "example_en", "example_fa", "family")


def curated() -> dict[str, dict]:
    """{lemma: fields} from data/curated/504_lesson_XX.json; these override the automatic ones."""
    out = {}
    for f in sorted((fetch.DATA / "curated").glob("504_lesson_*.json")):
        for e in json.loads(f.read_text("utf-8")):
            out[e["lemma"]] = {k: e[k] for k in CURATED_FIELDS if k in e}
    return out


POS = "Noun|Verb|Adjective|Adverb|Pronoun|Preposition|Conjunction|Determiner|Interjection|Numeral|Article"


def plain(wikitext: str) -> str:
    """'{{lb|en|x}} To [[give up]] or [[relinquish|let go]]<ref/>' → 'To give up or let go'."""
    s = re.sub(r"<ref[^>]*/>|<ref.*?</ref>|<[^>]+>", "", wikitext)
    while re.search(r"\{\{[^{}]*\}\}", s):
        s = re.sub(r"\{\{[^{}]*\}\}", "", s)
    s = re.sub(r"\[\[(?:[^|\]]*\|)?([^\]]*)\]\]", r"\1", s).replace("'''", "").replace("''", "")
    return re.sub(r"\s+", " ", s).strip(" :;,")


def wiki_fields(en: str) -> tuple[dict, list[str]]:
    """English Wiktionary section → (pos/ipa/en_definition, audio file names)."""
    pos = re.search(rf"^===+\s*({POS})\s*=+", en, re.M)
    ipa = re.search(r"\{\{IPA\|en\|(?:[^|}]*=[^|}]*\|)*([/\[][^|}]*)", en)  # skips a=GA| etc.
    definition = next((d for line in en.splitlines() if line.startswith("# ")
                       if len(d := plain(line[2:])) > 2), None)
    files = re.findall(r"\{\{audio\|en\|([^|}]+)", en)
    return {"pos": pos[1].lower() if pos else "unknown", "ipa": ipa[1] if ipa else None,
            "en_definition": definition}, files


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    fetch.sources()
    banks, forms = read_banks()
    rank = {w: i + 1 for i, w in enumerate(top_n_list("en", 100_000))}
    lookup = Lookup(fetch.E2P)
    fa = {w: m for w in banks if (m := lookup.meanings(w))}  # no meaning → validate.py lists it
    wiki = fetch.wiktionary(sorted(fa))
    cur = curated()
    words = []
    for i, lemma in enumerate(sorted(fa, key=lambda w: rank.get(w, 10**6))):
        if i % 250 == 0:
            print(f"audio {i}/{len(fa)} {lemma}", flush=True)
        fields, files = wiki_fields(wiki[lemma])
        fields |= {"fa_meanings": fa[lemma], "family": [x for x in forms.get(lemma, []) if x != lemma]}
        words.append(Word(
            lemma=lemma, banks=banks[lemma],
            # shortcut: not in wordfreq's top 100k → rank 100001, fine while bands stop at 10k
            freq_rank=rank.get(lemma, 100_001),
            audio_url=fetch.audio(lemma, files),
            **fields | cur.get(lemma, {})).model_dump(exclude_none=True))
    fetch.BUILD.mkdir(exist_ok=True)
    (fetch.BUILD / "words.json").write_text(json.dumps(words, ensure_ascii=False, indent=1), "utf-8")
    used = {w["audio_url"].rsplit("/", 1)[1] for w in words if "audio_url" in w}
    for mp3 in fetch.AUDIO.glob("*.mp3"):
        if mp3.name not in used:  # e.g. a word added to exclude.txt
            mp3.unlink()
    print(f"words.json: {len(words)} words ({len(cur)} curated)")
    make_pseudowords.main(set(banks))
    print("pseudowords.json: done")


if __name__ == "__main__":
    main()
