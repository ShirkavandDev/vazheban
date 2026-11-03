from datetime import date, datetime

from pydantic import BaseModel

from app.schemas.study import FieldState


class DayCount(BaseModel):
    date: date  # Tehran calendar day (Gregorian; the frontend shows Jalali)
    count: int


class EstimatePoint(BaseModel):
    at: datetime
    estimate: int
    estimate_low: int
    estimate_high: int


class VocabPoint(BaseModel):
    date: date  # Tehran calendar day
    size: int  # latest placement estimate + words learned since (services/stats.vocab_trend)


class LessonProgress(BaseModel):
    lesson: int | None  # 504: lesson, ngsl: level
    total: int
    started: int  # has a card (studied or known from placement)
    learned: int  # maturity review or mastered
    mastered: int


class BankProgress(LessonProgress):
    slug: str
    title_fa: str
    lessons: list[LessonProgress]


class OverviewOut(BaseModel):
    total: int
    learning: int
    review: int
    mastered: int
    due_today: int
    reviews_today: int
    new_today: int
    daily_goal: int
    streak_days: int
    activity: list[DayCount]  # last 365 days, days with reviews only
    estimate_history: list[EstimatePoint]
    vocab_trend: list[VocabPoint]  # ≤ 60 days, evenly spaced, ending today; [] before any data
    banks: list[BankProgress]


class FieldPoint(BaseModel):
    card_id: int
    word_id: int
    lemma: str
    days_since_review: float
    retrievability: float
    stability: float
    state: FieldState
    due: datetime


class CurvePoint(BaseModel):
    x: float  # days since review / stability
    r: float


class MemoryFieldOut(BaseModel):
    at: datetime
    points: list[FieldPoint]
    curve: list[CurvePoint]  # shared decay shape: a card's curve is r(t / its stability)


class HistoryPoint(BaseModel):
    at: datetime
    r: float


class ReviewMark(BaseModel):
    at: datetime
    rating: int


class HistoryOut(BaseModel):
    card_id: int
    word_id: int
    now: datetime  # points after this are a projection
    due: datetime
    points: list[HistoryPoint]
    reviews: list[ReviewMark]
