from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class LessonOut(BaseModel):
    lesson: int | None  # 504: lesson, ngsl: level
    word_count: int


class BankOut(BaseModel):
    slug: str
    title_fa: str
    licence: str
    word_count: int
    lessons: list[LessonOut]


class WordBrief(BaseModel):
    """One row of a bank listing."""

    id: int
    lemma: str
    pos: str
    fa_meanings: list[str]
    lesson: int | None
    position: int


class BankRef(BaseModel):
    slug: str
    lesson: int | None
    position: int


class WordOut(BaseModel):
    """Full card content."""

    id: int
    lemma: str
    pos: str
    ipa: str | None
    audio_url: str | None
    fa_meanings: list[str]
    en_definition: str | None
    example_en: str | None
    example_fa: str | None
    family: list[str]
    freq_rank: int
    banks: list[BankRef]


class MyWordOut(BaseModel):
    """One of the learner's words (a card), for the Words page."""

    word_id: int
    card_id: int
    lemma: str
    pos: str
    fa_meanings: list[str]  # first two
    state: Literal["due", "mastered", "learning", "review"]  # as in the Memory Field, now
    maturity: Literal["learning", "review", "mastered"]  # ignoring whether it is due
    due: datetime
    due_today: bool  # due before the end of today (Tehran): in today's review
    retrievability: float | None  # recall probability now; null before the first review
    stability: float | None
    reps: int
    lapses: int
    known_from_placement: bool
    created_at: datetime
    last_review: datetime | None
