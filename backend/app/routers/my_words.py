"""The learner's own words (every card), for the Words page."""
from fastapi import APIRouter
from sqlalchemy import select

from app.db import utcnow
from app.models import UserCard, Word
from app.schemas.words import MyWordOut
from app.services import srs, stats
from app.services.auth import CurrentUser, DbDep

router = APIRouter(tags=["words"])


@router.get("/me/words", response_model=list[MyWordOut],
            responses={401: {"description": "not_authenticated"}})
def my_words(user: CurrentUser, db: DbDep) -> list[MyWordOut]:
    """Every card with its state and recall now, newest first."""
    now = utcnow()
    end = stats.day_end(now)
    rows = db.execute(
        select(UserCard, Word.lemma, Word.pos, Word.fa_meanings)
        .join(Word, Word.id == UserCard.word_id)
        .where(UserCard.user_id == user.id)
        .order_by(UserCard.created_at.desc(), UserCard.id.desc())).all()
    return [
        MyWordOut(
            word_id=c.word_id, card_id=c.id, lemma=lemma, pos=pos, fa_meanings=fa[:2],
            state=srs.field_state(c.due, c.stability, c.mastered_at, now),
            maturity=srs.maturity(c.stability, c.mastered_at), due=c.due,
            due_today=c.due < end,
            retrievability=(srs.retrievability(srs.load(c.fsrs_card), now)
                            if c.last_review is not None else None),
            stability=c.stability, reps=c.reps, lapses=c.lapses,
            known_from_placement=c.known_from_placement, created_at=c.created_at,
            last_review=c.last_review)
        for c, lemma, pos, fa in rows
    ]
