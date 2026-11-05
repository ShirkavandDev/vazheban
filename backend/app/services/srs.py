"""Spaced repetition (PLAN §2.5): a thin wrapper over the `fsrs` package (v6) plus our own rules
(mastery, in-session re-queue, queue order). Pure: no DB. Datetimes are tz-aware UTC.
"""
import math
import random
from collections.abc import Callable, Sequence
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from operator import attrgetter
from typing import Any

from fsrs import Card, Rating, ReviewLog, Scheduler, State

# No FSRS learning steps: every rating schedules whole days, so the interval under each button is
# what really happens. Short-term repeats come from the in-session re-queue (requeue_offset).
# No fuzz: previews match the real schedule and tests are deterministic.
SCHEDULER = Scheduler(
    desired_retention=0.9, learning_steps=(), relearning_steps=(), enable_fuzzing=False
)

MASTERED_STABILITY = 60.0  # days (D4)
MASTERED_STREAK = 3  # last N reviews must all be ≥ Good (D4)
YOUNG_STABILITY = 21.0  # below this a card is "learning" in the Memory Field
SESSION_WINDOW = timedelta(hours=3)  # reviews of a card this recent count as "this session"
REQUEUE_GAP = (3, 5)  # an Again card comes back 3–5 positions later
SESSION_CAP = 50
EXTRA_MAX = 20  # "learn more" asks for at most this many new words beyond the daily goal
PLACEMENT_STABILITY = 30.0  # days, for words known from the placement exam
PLACEMENT_DIFFICULTY = 5.0
PLACEMENT_DUE_DAYS = (7, 30)  # their first light check is spread over this range

RATING_NAMES = ("again", "hard", "good", "easy")


def new_card(word_id: int, now: datetime) -> Card:
    return Card(card_id=word_id, due=now)


def placement_card(word_id: int, now: datetime, index: int, count: int) -> Card:
    """A known word: already in long-term memory, first check spread out so they trickle in."""
    lo, hi = PLACEMENT_DUE_DAYS
    days = lo + (hi - lo) * index / max(count - 1, 1)
    return Card(card_id=word_id, state=State.Review, step=None, stability=PLACEMENT_STABILITY,
                difficulty=PLACEMENT_DIFFICULTY, last_review=now, due=now + timedelta(days=days))


def load(data: dict[str, Any]) -> Card:
    return Card.from_dict(data)  # type: ignore[arg-type]


def card_columns(card: Card) -> dict[str, Any]:
    """UserCard column values for a fsrs card."""
    return {
        "fsrs_card": card.to_dict(),
        "due": card.due,
        "stability": card.stability,
        "difficulty": card.difficulty,
        "state": card.state.name.lower(),
        "last_review": card.last_review,
    }


def review(card: Card, rating: int, now: datetime,
           elapsed_ms: int | None = None) -> tuple[Card, ReviewLog]:
    return SCHEDULER.review_card(card, Rating(rating), now, elapsed_ms)


def next_intervals(card: Card, now: datetime) -> dict[str, int]:
    """Seconds until due for each rating, shown under the buttons. review_card copies the card."""
    return {
        name: round((SCHEDULER.review_card(card, rating, now)[0].due - now).total_seconds())
        for name, rating in zip(RATING_NAMES, Rating, strict=True)
    }


def retrievability(card: Card, at: datetime) -> float:
    """Recall probability at `at`, from the library (whole days since the last review)."""
    return SCHEDULER.get_card_retrievability(card, at)


_EPOCH = datetime(2000, 1, 1, tzinfo=UTC)
_CURVE_S = 1000.0  # big synthetic stability so the library's whole-day rounding doesn't show


@lru_cache
def decay_curve(points: int = 61) -> tuple[tuple[float, float], ...]:
    """R as a function of x = days_since_review / stability, sampled with the library.

    R depends only on t/S, so the frontend draws any card's curve by scaling x by its stability
    instead of re-implementing the formula. x is log-spaced from 0.01 to 1000.
    """
    card = Card(card_id=0, state=State.Review, step=None, stability=_CURVE_S, difficulty=5.0,
                last_review=_EPOCH, due=_EPOCH)
    xs = [0.0] + [10 ** (-2 + 5 * i / (points - 2)) for i in range(points - 1)]
    return tuple(
        (x, retrievability(card, _EPOCH + timedelta(days=round(x * _CURVE_S)))) for x in xs
    )


def is_mastered(stability: float | None, last_ratings: Sequence[int]) -> bool:
    """D4: stability ≥ 60 days and the last 3 reviews were all Good or Easy."""
    recent = list(last_ratings)[-MASTERED_STREAK:]
    return (stability is not None and stability >= MASTERED_STABILITY
            and len(recent) == MASTERED_STREAK and all(r >= Rating.Good for r in recent))


def needs_requeue(rating: int, earlier: Sequence[int]) -> bool:
    """Again → repeat in this session. Hard also repeats while an earlier Again in the session
    hasn't been followed by Good/Easy yet ("until rated Good/Easy once")."""
    if rating == Rating.Again:
        return True
    if rating == Rating.Hard:
        for r in reversed(earlier):
            if r >= Rating.Good:
                return False
            if r == Rating.Again:
                return True
    return False


def requeue_offset(rating: int, earlier: Sequence[int],
                   rng: random.Random | None = None) -> int | None:
    """How many positions later the card comes back in this session, or None."""
    if not needs_requeue(rating, earlier):
        return None
    return (rng or random).randint(*REQUEUE_GAP)


def maturity(stability: float | None, mastered_at: datetime | None) -> str:
    """mastered (D4) › learning (stability < 21 d) › review."""
    if mastered_at is not None:
        return "mastered"
    if stability is None or stability < YOUNG_STABILITY:
        return "learning"
    return "review"


def field_state(due: datetime, stability: float | None, mastered_at: datetime | None,
                at: datetime) -> str:
    """Colour class in the Memory Field: due at `at`, else the card's maturity."""
    return "due" if due <= at else maturity(stability, mastered_at)


def new_quota(daily_goal: int, new_today: int, due_count: int, cap: int = SESSION_CAP,
              extra: int = 0) -> int:
    """New words still allowed in this session: what's left of today's goal plus `extra` words
    the learner asked for on top ("learn more"), within the cap."""
    return max(0, min(max(0, daily_goal - new_today) + extra, cap - due_count))


def build_queue[T, U](due: Sequence[T], new: Sequence[U], daily_goal: int, new_today: int,
                      cap: int = SESSION_CAP,
                      due_key: Callable[[T], Any] = attrgetter("due"),
                      extra: int = 0) -> tuple[list[T], list[U]]:
    """Due cards first (oldest due first), then new words up to the daily goal (+ extra);
    ≤ cap in total."""
    due_part = sorted(due, key=due_key)[:cap]
    return due_part, list(new)[:new_quota(daily_goal, new_today, len(due_part), cap, extra)]


def history_points(segments: Sequence[tuple[datetime, float]], end: datetime,
                   max_points: int = 30) -> list[tuple[datetime, float]]:
    """Sawtooth series. Each segment starts at a review (R = 1) with the stability set by that
    review, and decays until the next segment starts (or `end`). Sampled at whole days, since the
    library counts whole days; ≤ max_points samples per segment plus its end point."""
    out: list[tuple[datetime, float]] = []
    for i, (start, stability) in enumerate(segments):
        stop = segments[i + 1][0] if i + 1 < len(segments) else max(end, start)
        card = Card(card_id=0, state=State.Review, step=None, stability=stability,
                    difficulty=PLACEMENT_DIFFICULTY, last_review=start, due=start)
        days = (stop - start).days
        step = max(1, math.ceil(days / max_points))
        for d in range(0, days + 1, step):
            t = start + timedelta(days=d)
            out.append((t, retrievability(card, t)))
        if out[-1][0] != stop:
            out.append((stop, retrievability(card, stop)))  # the value just before the next review
    return out
