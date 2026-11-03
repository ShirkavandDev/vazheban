"""Dashboard numbers, the Memory Field and per-card memory history. Retrievability always comes
from the fsrs library (services/srs.py)."""
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import utcnow
from app.models import BankWord, PlacementSession, ReviewLog, User, UserCard, Word, WordBank
from app.routers.study import new_today
from app.schemas.stats import (
    BankProgress,
    CurvePoint,
    DayCount,
    EstimatePoint,
    FieldPoint,
    HistoryOut,
    HistoryPoint,
    LessonProgress,
    MemoryFieldOut,
    OverviewOut,
    ReviewMark,
    VocabPoint,
)
from app.services import srs, stats
from app.services.auth import CurrentUser, DbDep

router = APIRouter(tags=["stats"])
AUTH = {401: {"description": "not_authenticated"}}


def _bank_progress(db: Session, user: User) -> list[BankProgress]:
    """Per bank and lesson/level: words with a card, learned (review or mastered), mastered."""
    kind = {w: srs.maturity(s, m) for w, s, m in db.execute(
        select(UserCard.word_id, UserCard.stability, UserCard.mastered_at)
        .where(UserCard.user_id == user.id))}
    groups: dict[int, dict[int | None, LessonProgress]] = {}
    for bank_id, lesson, word_id in db.execute(
            select(BankWord.bank_id, BankWord.lesson, BankWord.word_id)
            .order_by(BankWord.bank_id, BankWord.lesson)):
        g = groups.setdefault(bank_id, {}).setdefault(
            lesson, LessonProgress(lesson=lesson, total=0, started=0, learned=0, mastered=0))
        g.total += 1
        k = kind.get(word_id)
        g.started += k is not None
        g.learned += k in ("review", "mastered")
        g.mastered += k == "mastered"
    out = []
    for bank in db.scalars(select(WordBank).order_by(WordBank.id)):
        lessons = list(groups.get(bank.id, {}).values())
        out.append(BankProgress(
            slug=bank.slug, title_fa=bank.title_fa, lessons=lessons, lesson=None,
            **{f: sum(getattr(x, f) for x in lessons)
               for f in ("total", "started", "learned", "mastered")}))
    return out


@router.get("/stats/overview", response_model=OverviewOut, responses=AUTH)
def stats_overview(user: CurrentUser, db: DbDep) -> OverviewOut:
    now = utcnow()
    today = stats.local_date(now)
    cards = db.execute(select(UserCard.due, UserCard.stability, UserCard.mastered_at)
                       .where(UserCard.user_id == user.id)).all()
    kinds = [srs.maturity(s, m) for _, s, m in cards]
    times = db.scalars(select(ReviewLog.reviewed_at).where(
        ReviewLog.user_id == user.id, ReviewLog.reviewed_at >= now - timedelta(days=366)))
    per_day = stats.activity(times)
    history = db.execute(
        select(PlacementSession.finished_at, PlacementSession.estimate,
               PlacementSession.estimate_low, PlacementSession.estimate_high)
        .where(PlacementSession.user_id == user.id, PlacementSession.finished_at.is_not(None))
        .order_by(PlacementSession.finished_at)).all()
    # When each studied card first reached review maturity (placement cards are in the estimate).
    learned = db.scalars(
        select(func.min(ReviewLog.reviewed_at))
        .join(UserCard, UserCard.id == ReviewLog.user_card_id)
        .where(ReviewLog.user_id == user.id, UserCard.known_from_placement.is_(False),
               ReviewLog.stability >= srs.YOUNG_STABILITY)
        .group_by(ReviewLog.user_card_id))
    trend = stats.vocab_trend([(t, e) for t, e, _, _ in history], learned, today)
    return OverviewOut(
        total=len(cards), learning=kinds.count("learning"), review=kinds.count("review"),
        mastered=kinds.count("mastered"),
        due_today=sum(due < stats.day_end(now) for due, _, _ in cards),
        reviews_today=per_day.get(today, 0), new_today=new_today(db, user.id, now),
        daily_goal=user.daily_goal, streak_days=stats.streak(per_day, today),
        activity=[DayCount(date=d, count=c) for d, c in sorted(per_day.items())
                  if d > today - timedelta(days=365)],
        estimate_history=[EstimatePoint(at=t, estimate=e, estimate_low=lo, estimate_high=hi)
                          for t, e, lo, hi in history],
        vocab_trend=[VocabPoint(date=d, size=n) for d, n in trend],
        banks=_bank_progress(db, user),
    )


@router.get("/stats/memory-field", response_model=MemoryFieldOut, responses=AUTH)
def memory_field(user: CurrentUser, db: DbDep, at: datetime | None = None) -> MemoryFieldOut:
    """Every studied word's recall probability at `at` (default now; later = slider ahead)."""
    at = utcnow() if at is None else (at if at.tzinfo else at.replace(tzinfo=UTC)).astimezone(UTC)
    rows = db.execute(select(UserCard, Word.lemma).join(Word, Word.id == UserCard.word_id)
                      .where(UserCard.user_id == user.id, UserCard.last_review.is_not(None))).all()
    points = [
        FieldPoint(
            card_id=c.id, word_id=c.word_id, lemma=lemma, stability=c.stability, due=c.due,
            days_since_review=round(max(0.0, (at - c.last_review).total_seconds() / 86400), 3),
            retrievability=srs.retrievability(srs.load(c.fsrs_card), at),
            state=srs.field_state(c.due, c.stability, c.mastered_at, at),
        )
        for c, lemma in rows
    ]
    return MemoryFieldOut(at=at, points=points,
                          curve=[CurvePoint(x=x, r=r) for x, r in srs.decay_curve()])


@router.get("/cards/{card_id}/history", response_model=HistoryOut,
            responses={**AUTH, 404: {"description": "card_not_found"}})
def card_history(card_id: int, user: CurrentUser, db: DbDep) -> HistoryOut:
    """Sawtooth: recall probability between reviews, projected on to max(now, due)."""
    card = db.get(UserCard, card_id)
    if card is None or card.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "card_not_found")
    logs = list(db.scalars(select(ReviewLog).where(ReviewLog.user_card_id == card.id)
                           .order_by(ReviewLog.reviewed_at, ReviewLog.id)))
    segments = [(card.created_at, srs.PLACEMENT_STABILITY)] if card.known_from_placement else []
    segments += [(log.reviewed_at, log.stability) for log in logs if log.stability is not None]
    now = utcnow()
    return HistoryOut(
        card_id=card.id, word_id=card.word_id, now=now, due=card.due,
        points=[HistoryPoint(at=t, r=r)
                for t, r in srs.history_points(segments, max(now, card.due))],
        reviews=[ReviewMark(at=log.reviewed_at, rating=log.rating) for log in logs],
    )
