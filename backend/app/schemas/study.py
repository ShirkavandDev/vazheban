from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.words import WordOut

FieldState = Literal["due", "mastered", "learning", "review"]


class Intervals(BaseModel):
    """Seconds until the card is due again, for each rating."""

    again: int
    hard: int
    good: int
    easy: int


class QueueItem(BaseModel):
    word: WordOut
    card_id: int | None  # null for a new word
    is_new: bool
    due: datetime | None
    state: FieldState | None
    intervals: Intervals


class QueueOut(BaseModel):
    items: list[QueueItem]
    due_count: int
    new_count: int
    new_today: int  # new words already started today
    daily_goal: int
    more_available: bool  # the bank has new words beyond this queue ("learn more" can offer them)


class ReviewIn(BaseModel):
    word_id: int
    rating: int = Field(ge=1, le=4)  # 1 again · 2 hard · 3 good · 4 easy
    elapsed_ms: int | None = Field(default=None, ge=0, le=3_600_000)
    # Made by the client, one per rating: a retry with the same id is not counted twice.
    review_id: str | None = Field(default=None, min_length=8, max_length=36)


class ReviewOut(BaseModel):
    card_id: int
    due: datetime
    state: FieldState
    stability: float
    mastered: bool
    newly_mastered: bool
    requeue_in: int | None  # show this card again this many positions later; null = done for now
    intervals: Intervals  # for when it comes back
