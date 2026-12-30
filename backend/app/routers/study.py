"""Study session: today's queue and reviews. Scheduling rules live in services/srs.py."""
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import utcnow
from app.models import BankWord, PlacementSession, ReviewLog, User, UserCard, Word, WordBank
from app.schemas.study import Intervals, QueueItem, QueueOut, ReviewIn, ReviewOut
from app.services import srs, stats
from app.services.auth import CurrentUser, DbDep
from app.services.words import word_outs

router = APIRouter(prefix="/study", tags=["study"])
AUTH = {401: {"description": "not_authenticated"}}


def new_today(db: Session, user_id: int, now) -> int:
    """New words started today (placement cards don't count)."""
    return db.scalar(select(func.count()).select_from(UserCard).where(
        UserCard.user_id == user_id, UserCard.known_from_placement.is_(False),
        UserCard.created_at >= stats.day_start(now)))


def _new_word_ids(db: Session, user: User, limit: int) -> list[int]:
    """Next words without a card, from the user's chosen bank (lesson/position order) or, for
    "auto", by frequency starting past half of the latest placement estimate."""
    if limit <= 0:
        return []
    carded = select(UserCard.word_id).where(UserCard.user_id == user.id)
    if user.study_bank in ("504", "ngsl"):
        query = (select(BankWord.word_id)
                 .join(WordBank, WordBank.id == BankWord.bank_id)
                 .where(WordBank.slug == user.study_bank, BankWord.word_id.not_in(carded))
                 .order_by(BankWord.lesson, BankWord.position))
        if user.study_lesson is not None:
            query = query.where(BankWord.lesson >= user.study_lesson)
    else:
        estimate = db.scalar(
            select(PlacementSession.estimate)
            .where(PlacementSession.user_id == user.id, PlacementSession.finished_at.is_not(None))
            .order_by(PlacementSession.finished_at.desc()).limit(1)) or 0
        query = (select(Word.id)
                 .where(Word.id.not_in(carded), Word.freq_rank > estimate // 2)
                 .order_by(Word.freq_rank, Word.id))
    return list(db.scalars(query.limit(limit)))


@router.get("/queue", response_model=QueueOut, responses=AUTH)
def study_queue(user: CurrentUser, db: DbDep,
                extra: Annotated[int, Query(ge=0, le=srs.EXTRA_MAX)] = 0) -> QueueOut:
    """Due cards (oldest first, due before the end of today) then new words up to the daily goal;
    at most srs.SESSION_CAP items. `extra` adds that many new words beyond what is left of the
    goal ("learn more" after the goal is met)."""
    now = utcnow()
    due_rows = list(db.scalars(
        select(UserCard).where(UserCard.user_id == user.id, UserCard.due < stats.day_end(now))
        .order_by(UserCard.due).limit(srs.SESSION_CAP)))
    started = new_today(db, user.id, now)
    quota = srs.new_quota(user.daily_goal, started, len(due_rows), extra=extra)
    candidates = _new_word_ids(db, user, quota + 1)  # one more tells whether more are left
    due_rows, new_ids = srs.build_queue(due_rows, candidates, user.daily_goal, started,
                                        extra=extra)

    words = word_outs(db, db.scalars(select(Word).where(
        Word.id.in_([c.word_id for c in due_rows] + new_ids))))
    items = [
        QueueItem(word=words[c.word_id], card_id=c.id, is_new=False, due=c.due,
                  state=srs.field_state(c.due, c.stability, c.mastered_at, now),
                  intervals=Intervals(**srs.next_intervals(srs.load(c.fsrs_card), now)))
        for c in due_rows
    ]
    items += [
        QueueItem(word=words[w], card_id=None, is_new=True, due=None, state=None,
                  intervals=Intervals(**srs.next_intervals(srs.new_card(w, now), now)))
        for w in new_ids
    ]
    return QueueOut(items=items, due_count=len(due_rows), new_count=len(new_ids),
                    new_today=started, daily_goal=user.daily_goal,
                    more_available=len(candidates) > len(new_ids))


def _earlier_ratings(db: Session, card_id: int, now, before_id: int | None = None) -> list[int]:
    """Ratings of this card in the current session, oldest first."""
    query = select(ReviewLog.rating).where(ReviewLog.user_card_id == card_id,
                                           ReviewLog.reviewed_at >= now - srs.SESSION_WINDOW)
    if before_id is not None:
        query = query.where(ReviewLog.id < before_id)
    return list(db.scalars(query.order_by(ReviewLog.reviewed_at, ReviewLog.id)))


def _saved_review(db: Session, user_id: int, review_id: str | None) -> ReviewOut | None:
    """The answer for a review that is already stored (its first reply never reached the client)."""
    if review_id is None:
        return None
    log = db.scalar(select(ReviewLog).where(ReviewLog.user_id == user_id,
                                            ReviewLog.review_id == review_id))
    if log is None:
        return None
    row = db.get_one(UserCard, log.user_card_id)
    now = utcnow()
    return ReviewOut(
        card_id=row.id, due=row.due, stability=row.stability,
        mastered=row.mastered_at is not None,
        newly_mastered=row.mastered_at == log.reviewed_at,
        state=srs.field_state(row.due, row.stability, row.mastered_at, now),
        requeue_in=srs.requeue_offset(
            log.rating, _earlier_ratings(db, row.id, log.reviewed_at, before_id=log.id)),
        intervals=Intervals(**srs.next_intervals(srs.load(row.fsrs_card), now)),
    )


@router.post("/review", response_model=ReviewOut,
             responses={**AUTH, 404: {"description": "word_not_found"}})
def study_review(body: ReviewIn, user: CurrentUser, db: DbDep) -> ReviewOut:
    """Rate a card (a new word gets its card on its first rating). Safe to repeat with the same
    `review_id`: the rating is stored once and the same card state comes back."""
    if (saved := _saved_review(db, user.id, body.review_id)) is not None:
        return saved
    user_id = user.id
    try:
        return _store_review(body, user_id, db)
    except IntegrityError:
        # The same request arrived twice at once and the other one was stored first.
        db.rollback()
        if (saved := _saved_review(db, user_id, body.review_id)) is not None:
            return saved
        raise


def _store_review(body: ReviewIn, user_id: int, db: Session) -> ReviewOut:
    if db.get(Word, body.word_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "word_not_found")
    now = utcnow()
    row = db.scalar(select(UserCard).where(UserCard.user_id == user_id,
                                           UserCard.word_id == body.word_id))
    earlier: list[int] = []
    if row is None:
        card = srs.new_card(body.word_id, now)
        row = UserCard(user_id=user_id, word_id=body.word_id, reps=0, lapses=0, created_at=now)
        db.add(row)
    else:
        card = srs.load(row.fsrs_card)
        earlier = _earlier_ratings(db, row.id, now)

    if body.rating == 1 and card.last_review is not None:
        row.lapses += 1
    card, _ = srs.review(card, body.rating, now, body.elapsed_ms)
    for column, value in srs.card_columns(card).items():
        setattr(row, column, value)
    row.reps += 1
    db.flush()
    db.add(ReviewLog(user_card_id=row.id, user_id=user_id, rating=body.rating, reviewed_at=now,
                     elapsed_ms=body.elapsed_ms, stability=card.stability,
                     difficulty=card.difficulty, review_id=body.review_id))
    db.flush()

    last = list(db.scalars(select(ReviewLog.rating).where(ReviewLog.user_card_id == row.id)
                           .order_by(ReviewLog.reviewed_at.desc(), ReviewLog.id.desc())
                           .limit(srs.MASTERED_STREAK)))[::-1]
    mastered = srs.is_mastered(card.stability, last)
    newly_mastered = mastered and row.mastered_at is None
    row.mastered_at = (row.mastered_at or now) if mastered else None
    db.commit()
    return ReviewOut(
        card_id=row.id, due=row.due, stability=card.stability, mastered=mastered,
        newly_mastered=newly_mastered,
        state=srs.field_state(row.due, card.stability, row.mastered_at, now),
        requeue_in=srs.requeue_offset(body.rating, earlier),
        intervals=Intervals(**srs.next_intervals(card, now)),
    )
