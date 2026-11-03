from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

Level = Literal["beginner", "elementary", "intermediate", "upper_intermediate", "advanced"]


class Stage1ItemOut(BaseModel):
    item_id: int
    text: str  # a real word or a pseudoword; the client can't tell which


class PlacementStartOut(BaseModel):
    session_id: int
    guest_token: str | None  # only for guests; send it back with answers and claim
    items: list[Stage1ItemOut]


class AnswerIn(BaseModel):
    item_id: int
    answer: str = Field(max_length=16)  # yesno: "yes" | "no" · mc: an option id | "idk"


class AnswersIn(BaseModel):
    guest_token: str | None = Field(default=None, max_length=64)
    answers: list[AnswerIn] = Field(max_length=200)


class OptionOut(BaseModel):
    id: str
    text: str  # Persian meaning


class McQuestion(BaseModel):
    item_id: int
    lemma: str
    options: list[OptionOut]
    number: int  # 1-based
    total: int


class BandOut(BaseModel):
    band: int  # 1–5 = 1k…5k, 6 = 6–8k, 7 = 9–10k
    p: float  # estimated share of the band's words known


class PlacementResult(BaseModel):
    estimate: int
    estimate_low: int
    estimate_high: int
    level: Level
    reliable: bool  # false when many pseudowords got a "yes"
    false_alarm_rate: float
    bands: list[BandOut]
    known_words: int
    cards_added: int  # known words added as cards (0 for guests until they claim)
    finished_at: datetime


class PlacementStep(BaseModel):
    stage: Literal["mc", "done"]
    false_alarm_note: bool  # show the gentle "you said yes to made-up words" note
    question: McQuestion | None = None
    result: PlacementResult | None = None


class ClaimIn(BaseModel):
    guest_token: str = Field(max_length=64)
