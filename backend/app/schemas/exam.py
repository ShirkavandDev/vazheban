from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.services.exam import MAX_SIZE

ExamScope = Literal["all", "weak", "recent"]
ExamMode = Literal["mixed", "meaning", "word", "listen", "spell"]
QuestionKind = Literal["meaning", "word", "listen", "blank", "spell"]


class ExamCreate(BaseModel):
    scope: ExamScope = "all"
    mode: ExamMode = "mixed"
    size: int = Field(default=10, ge=1, le=MAX_SIZE)  # ignored with word_ids
    # retry: ask exactly these words (the learner's own cards), e.g. the ones missed last time
    word_ids: list[int] | None = Field(default=None, min_length=1, max_length=MAX_SIZE)


class ExamPrompt(BaseModel):
    """What a question shows; which fields are set depends on the kind."""

    lemma: str | None = None  # meaning
    ipa: str | None = None  # meaning
    pos: str | None = None  # meaning, word, spell
    meanings: list[str] | None = None  # word, spell
    audio: bool | None = None  # listen: GET /exams/{id}/items/{item_id}/audio
    sentence: str | None = None  # blank: the example with "_____" in place of the word
    translation: str | None = None  # blank: the example's Persian translation (a hint)
    first_letter: str | None = None  # spell
    length: int | None = None  # spell


class ExamQuestion(BaseModel):
    item_id: int
    position: int  # 1-based
    kind: QuestionKind
    prompt: ExamPrompt
    options: list[str] | None  # null for spell (typed answer)


class ExamOut(BaseModel):
    id: int
    scope: str
    mode: ExamMode
    total: int
    questions: list[ExamQuestion]


class ExamAnswerIn(BaseModel):
    item_id: int
    answer: str = Field(max_length=64)  # option index ("0"–"3"), or the typed word for spell
    elapsed_ms: int | None = Field(default=None, ge=0, le=3_600_000)


class ExamWordOut(BaseModel):
    word_id: int
    card_id: int | None
    lemma: str
    fa_meanings: list[str]


class ExamAnswerOut(BaseModel):
    item_id: int
    correct: bool
    typo: bool  # spell: accepted with a one-letter slip
    answer: str  # the right option index, or the right spelling
    word: ExamWordOut
    answered: int
    score: int  # right answers so far
    total: int
    finished: bool


class ExamResultItem(BaseModel):
    item_id: int
    position: int
    kind: QuestionKind
    word: ExamWordOut
    given: str | None  # the chosen option's text, or what was typed
    correct: bool | None  # null: not answered
    typo: bool


class ExamResultOut(BaseModel):
    id: int
    scope: str
    mode: ExamMode
    total: int
    correct: int
    created_at: datetime
    finished_at: datetime | None
    items: list[ExamResultItem]


class ExamSummary(BaseModel):
    id: int
    scope: str
    mode: ExamMode
    total: int
    correct: int
    finished_at: datetime


class ExamsOverview(BaseModel):
    eligible: int  # studied words that can be asked
    recent: int  # of those, started in the last RECENT_DAYS days
    min_words: int
    history: list[ExamSummary]  # finished exams, newest first
    best_streak: int  # longest run of right answers in one exam


class ReviewWrongOut(BaseModel):
    moved: int  # cards made due today
