"""Placement exam engine (PLAN §2.3). Pure functions; routers/placement.py does the DB work.

Stage 1: yes/no on ~60 real words (by frequency band) + 20 pseudowords, corrected for false alarms.
Stage 2: 12–15 adaptive multiple-choice items that move up/down the bands.
Result: vocabulary size V = Σ p_b × band_size_b with a ± range, a level code, known words.
"""
import math
import random
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Band:
    no: int
    lo: int  # frequency ranks lo..hi (inclusive)
    hi: int

    @property
    def size(self) -> int:
        return self.hi - self.lo + 1


BANDS = (Band(1, 1, 1000), Band(2, 1001, 2000), Band(3, 2001, 3000), Band(4, 3001, 4000),
         Band(5, 4001, 5000), Band(6, 5001, 8000), Band(7, 8001, 10000))
BAND_NOS = tuple(b.no for b in BANDS)
MAX_VOCAB = sum(b.size for b in BANDS)  # 10,000
PER_BAND = {1: 9, 2: 9, 3: 9, 4: 9, 5: 8, 6: 8, 7: 8}  # 60 real words
PSEUDO_COUNT = 20
FALSE_ALARM_LIMIT = 0.25  # above this: gentle note, longer Stage 2, no known-word cards
STAGE2_ITEMS, STAGE2_ITEMS_LONG = 12, 15
STAGE1_WEIGHT = 3  # one MC answer weighs as much as 3 yes/no answers
OPTIONS = 4
# Level codes; the frontend shows مبتدی، پایه، متوسط، فرامتوسط، پیشرفته (approximate mapping).
LEVELS = ((1000, "beginner"), (2500, "elementary"), (4000, "intermediate"),
          (6000, "upper_intermediate"))
TOP_LEVEL = "advanced"


def band_of(rank: int) -> int | None:
    return next((b.no for b in BANDS if b.lo <= rank <= b.hi), None)


@dataclass(frozen=True)
class Candidate:
    """A real word that can appear in the exam."""

    word_id: int
    lemma: str
    band: int
    pos: str
    meanings: tuple[str, ...]

    @property
    def meaning(self) -> str:
        return self.meanings[0]


@dataclass(frozen=True)
class Stage1Item:
    word_id: int | None = None
    pseudo: str | None = None


def sample_stage1(by_band: Mapping[int, Sequence[int]], pseudowords: Sequence[str],
                  rng: random.Random) -> list[Stage1Item]:
    """PER_BAND real words from each band plus PSEUDO_COUNT pseudowords, shuffled."""
    items = [Stage1Item(word_id=w) for band, k in PER_BAND.items()
             for w in rng.sample(list(by_band.get(band, ())), min(k, len(by_band.get(band, ()))))]
    pseudo = rng.sample(list(pseudowords), min(PSEUDO_COUNT, len(pseudowords)))
    items += [Stage1Item(pseudo=p) for p in pseudo]
    rng.shuffle(items)
    return items


@dataclass(frozen=True)
class YesNo:
    band: int | None  # None for a pseudoword
    yes: bool


@dataclass
class Stage1Score:
    hits: dict[int, int]  # "yes" answers per band
    seen: dict[int, int]  # real words per band
    false_alarm: float  # share of pseudowords answered "yes"
    p: dict[int, float] = field(default_factory=dict)  # corrected knowledge per band

    @property
    def reliable(self) -> bool:
        return self.false_alarm <= FALSE_ALARM_LIMIT


def corrected(hit_rate: float, false_alarm: float) -> float:
    """p = max(0, (h − f) / (1 − f)); 0 when every pseudoword got a "yes"."""
    if false_alarm >= 1:
        return 0.0
    return max(0.0, (hit_rate - false_alarm) / (1 - false_alarm))


def score_stage1(answers: Iterable[YesNo]) -> Stage1Score:
    hits = dict.fromkeys(BAND_NOS, 0)
    seen = dict.fromkeys(BAND_NOS, 0)
    pseudo_yes = pseudo_seen = 0
    for a in answers:
        if a.band is None:
            pseudo_seen += 1
            pseudo_yes += a.yes
        else:
            seen[a.band] += 1
            hits[a.band] += a.yes
    f = pseudo_yes / pseudo_seen if pseudo_seen else 0.0
    p = {b: corrected(hits[b] / seen[b], f) if seen[b] else 0.0 for b in BAND_NOS}
    return Stage1Score(hits, seen, f, p)


def stage2_length(false_alarm: float) -> int:
    return STAGE2_ITEMS_LONG if false_alarm > FALSE_ALARM_LIMIT else STAGE2_ITEMS


def start_band(p: Mapping[int, float]) -> int:
    """The first band where knowledge drops below 50%, else the top band."""
    return next((b for b in BAND_NOS if p[b] < 0.5), BAND_NOS[-1])


def next_band(band: int, correct: bool) -> int:
    return min(BAND_NOS[-1], band + 1) if correct else max(BAND_NOS[0], band - 1)


def pick_mc_word(band: int, by_band: Mapping[int, Sequence[Candidate]], yes_ids: set[int],
                 used: set[int], rng: random.Random) -> Candidate | None:
    """An unused word from `band` (or the nearest band that has one). Stage-1 "yes" words come
    first, so Stage 2 can contradict them."""
    for b in sorted(BAND_NOS, key=lambda x: (abs(x - band), x)):
        pool = [c for c in by_band.get(b, ()) if c.word_id not in used]
        preferred = [c for c in pool if c.word_id in yes_ids]
        if preferred or pool:
            return rng.choice(preferred or pool)
    return None


def make_options(target: Candidate, pool: Sequence[Candidate],
                 rng: random.Random) -> list[Candidate]:
    """The target plus OPTIONS−1 distractors, shuffled; each option shows its first meaning.
    Distractors: same POS and band, then same POS, then anything. Texts are unique and never one
    of the target's own meanings."""
    tiers = (
        [c for c in pool if c.pos == target.pos and c.band == target.band],
        [c for c in pool if c.pos == target.pos],
        list(pool),
    )
    taken = set(target.meanings)
    chosen: list[Candidate] = []
    for tier in tiers:
        rng.shuffle(tier)
        for c in tier:
            if len(chosen) == OPTIONS - 1:
                break
            if c.word_id != target.word_id and c.meaning not in taken:
                chosen.append(c)
                taken.add(c.meaning)
    options = [target, *chosen]
    rng.shuffle(options)
    return options


@dataclass(frozen=True)
class McAnswer:
    band: int
    correct: bool  # False for a wrong answer and for "don't know"


def combine(score: Stage1Score, mc: Iterable[McAnswer]) -> tuple[dict[int, float], dict[int, int]]:
    """Per band: weighted average of Stage 1 (weight STAGE1_WEIGHT) and Stage 2 answers.
    Returns (p_b, evidence count n_b)."""
    right = dict.fromkeys(BAND_NOS, 0)
    asked = dict.fromkeys(BAND_NOS, 0)
    for a in mc:
        asked[a.band] += 1
        right[a.band] += a.correct
    p = {b: (STAGE1_WEIGHT * score.p[b] + right[b]) / (STAGE1_WEIGHT + asked[b]) for b in BAND_NOS}
    n = {b: score.seen[b] + asked[b] for b in BAND_NOS}
    return p, n


def _round100(x: float) -> int:
    return int(min(MAX_VOCAB, max(0, round(x / 100) * 100)))


def estimate(p: Mapping[int, float], n: Mapping[int, int]) -> tuple[int, int, int]:
    """(V, low, high), rounded to 100. Range = ±1.96 standard errors of the band proportions.
    The SE uses a smoothed proportion (p·n + 0.5) / (n + 1), so a perfectly consistent answerer
    still gets a range: ~9 sampled words can't pin a band of 1000 down exactly."""
    v = sum(p[b.no] * b.size for b in BANDS)
    var = 0.0
    for b in BANDS:
        k = max(n[b.no], 1)
        smooth = (p[b.no] * k + 0.5) / (k + 1)
        var += b.size ** 2 * smooth * (1 - smooth) / k
    half = 1.96 * math.sqrt(var)
    return _round100(v), _round100(v - half), _round100(v + half)


def level(v: int) -> str:
    return next((code for limit, code in LEVELS if v < limit), TOP_LEVEL)


def known_words(yes_ids: Iterable[int], mc_failed_ids: Iterable[int]) -> set[int]:
    """Stage-1 "yes" words that Stage 2 didn't contradict."""
    return set(yes_ids) - set(mc_failed_ids)
