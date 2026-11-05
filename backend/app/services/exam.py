"""Self-test exams on the learner's own words. Pure functions; routers/exams.py does the DB work.

Five question kinds, all about one target word:
  meaning  English word → pick its Persian meaning
  word     Persian meaning → pick the English word
  listen   hear the word → pick the English word
  blank    example sentence with the word blanked → pick the English word (curated words only)
  spell    Persian meaning → type the English word (one-letter slips count, marked as a typo)
Distractors come from the whole word table: same part of speech and a similar frequency first,
so the options are plausible and never repeat the answer or one of its forms.
"""
import random
import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field
from typing import Any

KINDS = ("meaning", "word", "listen", "blank", "spell")
MODES = ("mixed", "meaning", "word", "listen", "spell")  # what the learner can ask for
SCOPES = ("all", "weak", "recent")
OPTIONS = 4
MIN_WORDS = 3  # fewer studied words than this: no exam yet
MAX_SIZE = 30
NEAR = 40  # distractors are sampled from this many closest candidates
BLANK = "_____"
TYPO_MIN_LENGTH = 5  # a one-letter slip counts as right only in words this long or longer
RECENT_DAYS = 7


@dataclass(frozen=True)
class ExamWord:
    word_id: int
    lemma: str
    pos: str
    freq_rank: int
    meanings: tuple[str, ...]
    ipa: str | None = None
    audio_url: str | None = None
    example_en: str | None = None
    example_fa: str | None = None
    family: tuple[str, ...] = ()

    @property
    def meaning(self) -> str:
        return self.meanings[0]

    @property
    def forms(self) -> tuple[str, ...]:
        return (self.lemma, *self.family)


@dataclass
class Question:
    word_id: int
    kind: str
    prompt: dict[str, Any]
    options: list[str] | None  # None for spell
    answer: str  # index of the right option as a string, or the lemma for spell


@dataclass
class KindCounter:
    """Keeps a mixed exam varied: the least-used allowed kind goes next."""

    used: dict[str, int] = field(default_factory=lambda: dict.fromkeys(KINDS, 0))

    def pick(self, allowed: Sequence[str], rng: random.Random) -> str:
        low = min(self.used[k] for k in allowed)
        kind = rng.choice([k for k in allowed if self.used[k] == low])
        self.used[kind] += 1
        return kind


def blank_sentence(sentence: str, forms: Iterable[str]) -> str | None:
    """The sentence with the first form of the word (longest form first) blanked, or None."""
    for form in sorted({f for f in forms if f}, key=len, reverse=True):
        pattern = re.compile(rf"(?<![A-Za-z]){re.escape(form)}(?![A-Za-z])", re.IGNORECASE)
        if pattern.search(sentence):
            return pattern.sub(BLANK, sentence, count=1)
    return None


def allowed_kinds(word: ExamWord, mode: str) -> list[str]:
    """Kinds this word can be asked as. A specific mode falls back to «meaning» when the word
    can't be asked that way (no audio for listen)."""
    possible = {"meaning", "word", "spell"}
    if word.audio_url:
        possible.add("listen")
    if word.example_en and blank_sentence(word.example_en, word.forms):
        possible.add("blank")
    if mode == "mixed":
        return [k for k in KINDS if k in possible]
    return [mode] if mode in possible else ["meaning"]


def _nearest(target: ExamWord, pool: Sequence[ExamWord]) -> list[ExamWord]:
    return sorted((w for w in pool if w.word_id != target.word_id),
                  key=lambda w: (w.pos != target.pos, abs(w.freq_rank - target.freq_rank)))


def pick_distractors(target: ExamWord, pool: Sequence[ExamWord], texts: str,
                     rng: random.Random, n: int = OPTIONS - 1) -> list[str]:
    """`n` distinct option texts (`texts` = "meaning" or "lemma") from words close to the target.
    Never the answer, one of the target's meanings or forms, or a duplicate."""
    taken = {t.casefold() for t in (target.meanings if texts == "meaning" else target.forms)}
    near = _nearest(target, pool)
    out: list[str] = []
    for chunk in (near[:NEAR], near[NEAR:]):  # close candidates first, the rest if needed
        chunk = list(chunk)
        rng.shuffle(chunk)
        for w in chunk:
            text = w.meaning if texts == "meaning" else w.lemma
            if text.casefold() in taken:
                continue
            taken.add(text.casefold())
            out.append(text)
            if len(out) == n:
                return out
    return out


def _with_options(word: ExamWord, kind: str, prompt: dict[str, Any], right: str,
                  wrong: list[str], rng: random.Random) -> Question:
    options = [right, *wrong]
    rng.shuffle(options)
    return Question(word.word_id, kind, prompt, options, str(options.index(right)))


def make_question(word: ExamWord, kind: str, pool: Sequence[ExamWord],
                  rng: random.Random) -> Question:
    if kind == "meaning":
        prompt = {"lemma": word.lemma, "ipa": word.ipa, "pos": word.pos}
        return _with_options(word, kind, prompt, word.meaning,
                             pick_distractors(word, pool, "meaning", rng), rng)
    if kind == "spell":
        prompt = {"meanings": list(word.meanings[:2]), "pos": word.pos,
                  "first_letter": word.lemma[0], "length": len(word.lemma)}
        return Question(word.word_id, kind, prompt, None, word.lemma)
    if kind == "word":
        prompt = {"meanings": list(word.meanings[:2]), "pos": word.pos}
    elif kind == "listen":
        # The file name is the word, so the audio is served per exam item (routers/exams.py).
        prompt = {"audio": True}
    elif kind == "blank":
        prompt = {"sentence": blank_sentence(word.example_en or "", word.forms),
                  "translation": word.example_fa}
    else:
        raise ValueError(f"unknown question kind {kind!r}")
    return _with_options(word, kind, prompt, word.lemma,
                         pick_distractors(word, pool, "lemma", rng), rng)


def build_exam(targets: Sequence[ExamWord], pool: Sequence[ExamWord], mode: str,
               rng: random.Random) -> list[Question]:
    """One question per target, in the targets' order."""
    counter = KindCounter()
    return [make_question(w, counter.pick(allowed_kinds(w, mode), rng), pool, rng)
            for w in targets]


def normalise_spelling(text: str) -> str:
    """Case, outer spaces and punctuation don't count; inner runs of spaces become one."""
    text = re.sub(r"\s+", " ", text.strip().casefold())
    return re.sub(r"^[^\w]+|[^\w]+$", "", text)


def edit_distance(a: str, b: str) -> int:
    """Levenshtein distance with adjacent transpositions (optimal string alignment)."""
    rows = [list(range(len(b) + 1))]
    for i, ca in enumerate(a, 1):
        row = [i]
        for j, cb in enumerate(b, 1):
            cost = min(rows[-1][j] + 1, row[j - 1] + 1, rows[-1][j - 1] + (ca != cb))
            if i > 1 and j > 1 and ca == b[j - 2] and a[i - 2] == cb:
                cost = min(cost, rows[-2][j - 2] + 1)
            row.append(cost)
        rows.append(row)
    return rows[-1][-1]


def grade(kind: str, answer: str, given: str) -> tuple[bool, bool]:
    """(correct, typo). Spell accepts a one-letter slip in longer words, flagged as a typo."""
    if kind != "spell":
        return given == answer, False
    got, want = normalise_spelling(given), normalise_spelling(answer)
    if got == want:
        return True, False
    slip = len(want) >= TYPO_MIN_LENGTH and edit_distance(got, want) == 1
    return slip, slip


def choose_targets[T](cards: Sequence[T], scope: str, size: int, rng: random.Random,
                      recall: Any, created: Any) -> list[T]:
    """Which cards to ask: all (random), weak (lowest recall now) or recent (newest first).
    `recall` and `created` read a card's recall probability and creation time."""
    if scope == "weak":
        chosen = sorted(cards, key=recall)[:size]
    elif scope == "recent":
        chosen = sorted(cards, key=created, reverse=True)[:size]
    else:
        chosen = rng.sample(list(cards), min(size, len(cards)))
    chosen = list(chosen)
    rng.shuffle(chosen)
    return chosen
