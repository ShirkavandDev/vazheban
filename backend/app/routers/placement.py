"""Placement exam (§2.3) for users and guests. The algorithm lives in services/placement.py; this
module stores items and answers. Session progress is derived from its items."""
import json
import random
import secrets
from functools import lru_cache
from pathlib import Path

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import utcnow
from app.models import PlacementItem, PlacementSession, User, UserCard, Word
from app.schemas.placement import (
    AnswersIn,
    BandOut,
    ClaimIn,
    McQuestion,
    OptionOut,
    PlacementResult,
    PlacementStartOut,
    PlacementStep,
    Stage1ItemOut,
)
from app.services import placement as pe
from app.services import srs
from app.services.auth import CurrentUser, DbDep, OptionalUser, SettingsDep

router = APIRouter(prefix="/placement", tags=["placement"])
NOT_FOUND = {404: {"description": "placement_not_found"}}


@lru_cache
def _pseudowords(path: Path) -> tuple[str, ...]:
    return tuple(json.loads(path.read_text(encoding="utf-8")))


def _candidates(db: Session) -> dict[int, pe.Candidate]:
    rows = db.execute(
        select(Word.id, Word.lemma, Word.freq_rank, Word.pos, Word.fa_meanings)
        .where(Word.freq_rank <= pe.BANDS[-1].hi)
    ).all()
    return {i: pe.Candidate(i, lemma, pe.band_of(rank), pos, tuple(fa))
            for i, lemma, rank, pos, fa in rows if fa}


def _by_band(cands: dict[int, pe.Candidate]) -> dict[int, list[pe.Candidate]]:
    out: dict[int, list[pe.Candidate]] = {b: [] for b in pe.BAND_NOS}
    for c in cands.values():
        out[c.band].append(c)
    return out


def _session(db: Session, session_id: int, user: User | None,
             guest_token: str | None) -> PlacementSession:
    s = db.get(PlacementSession, session_id)
    if s is not None and s.user_id is not None:
        ok = user is not None and user.id == s.user_id
    else:
        ok = (s is not None and s.guest_token is not None and guest_token is not None
              and secrets.compare_digest(s.guest_token, guest_token))
    if not ok:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "placement_not_found")
    return s


def _items(db: Session, session_id: int) -> list[PlacementItem]:
    return list(db.scalars(select(PlacementItem).where(PlacementItem.session_id == session_id)
                           .order_by(PlacementItem.id)))


def _score(yesno: list[PlacementItem], cands: dict[int, pe.Candidate]) -> pe.Stage1Score:
    return pe.score_stage1(
        pe.YesNo(None if i.is_pseudo else cands[i.word_id].band, i.answer == "yes") for i in yesno
    )


def _result(s: PlacementSession, items: list[PlacementItem], cands: dict[int, pe.Candidate],
            cards_added: int) -> PlacementResult:
    yesno = [i for i in items if i.stage == "yesno"]
    mc = [i for i in items if i.stage == "mc" and i.answer is not None]
    score = _score(yesno, cands)
    p, _ = pe.combine(score, (pe.McAnswer(cands[i.word_id].band, bool(i.correct)) for i in mc))
    return PlacementResult(
        estimate=s.estimate, estimate_low=s.estimate_low, estimate_high=s.estimate_high,
        level=pe.level(s.estimate), reliable=score.reliable, false_alarm_rate=score.false_alarm,
        bands=[BandOut(band=b, p=round(p[b], 3)) for b in pe.BAND_NOS],
        known_words=len(_known(items)), cards_added=cards_added, finished_at=s.finished_at,
    )


def _known(items: list[PlacementItem]) -> set[int]:
    yes = (i.word_id for i in items if i.stage == "yesno" and not i.is_pseudo and i.answer == "yes")
    failed = (i.word_id for i in items if i.stage == "mc" and i.answer is not None and not i.correct)
    return pe.known_words(yes, failed)


def _add_known_cards(db: Session, user_id: int, word_ids: set[int]) -> int:
    """Known words become long-stability cards (light checks). Existing cards are left alone."""
    existing = set(db.scalars(select(UserCard.word_id).where(UserCard.user_id == user_id)))
    new = sorted(word_ids - existing)
    now = utcnow()
    for index, word_id in enumerate(new):
        card = srs.placement_card(word_id, now, index, len(new))
        db.add(UserCard(user_id=user_id, word_id=word_id, known_from_placement=True, reps=0,
                        lapses=0, created_at=now, **srs.card_columns(card)))
    return len(new)


@router.post("/start", response_model=PlacementStartOut, status_code=status.HTTP_201_CREATED)
def start_placement(db: DbDep, user: OptionalUser, settings: SettingsDep) -> PlacementStartOut:
    cands = _candidates(db)
    by_band = {b: [c.word_id for c in cs] for b, cs in _by_band(cands).items()}
    sampled = pe.sample_stage1(by_band, _pseudowords(settings.pseudowords_json), random.Random())
    s = PlacementSession(user_id=user.id if user else None,
                         guest_token=None if user else secrets.token_urlsafe(24))
    db.add(s)
    db.flush()
    rows = [PlacementItem(session_id=s.id, word_id=i.word_id, pseudo=i.pseudo,
                          is_pseudo=i.pseudo is not None, stage="yesno") for i in sampled]
    db.add_all(rows)
    db.commit()
    return PlacementStartOut(
        session_id=s.id, guest_token=s.guest_token,
        items=[Stage1ItemOut(item_id=r.id, text=r.pseudo or cands[r.word_id].lemma) for r in rows],
    )


@router.post("/{session_id}/answers", response_model=PlacementStep,
             responses={**NOT_FOUND, 409: {"description": "placement_finished | stage_mismatch"},
                        422: {"description": "bad_answers"}})
def placement_answers(session_id: int, body: AnswersIn, db: DbDep,
                      user: OptionalUser) -> PlacementStep:
    """Stage 1: every yes/no answer in one batch. Stage 2: one MC answer per call (option id or
    "idk"); each call returns the next question, then the result."""
    s = _session(db, session_id, user, body.guest_token)
    if s.finished_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "placement_finished")
    items = _items(db, s.id)
    yesno = [i for i in items if i.stage == "yesno"]
    mc = [i for i in items if i.stage == "mc"]
    answers = {a.item_id: a.answer for a in body.answers}

    if any(i.answer is None for i in yesno):
        if (len(answers) != len(body.answers) or set(answers) != {i.id for i in yesno}
                or not set(answers.values()) <= {"yes", "no"}):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "bad_answers")
        for i in yesno:
            i.answer = answers[i.id]
    else:
        pending = mc[-1] if mc and mc[-1].answer is None else None
        if pending is None or len(body.answers) != 1 or pending.id not in answers:
            raise HTTPException(status.HTTP_409_CONFLICT, "stage_mismatch")
        pending.answer = answers[pending.id]
        pending.correct = pending.answer == str(pending.word_id)

    cands = _candidates(db)
    score = _score(yesno, cands)
    s.false_alarm_rate = score.false_alarm
    total = pe.stage2_length(score.false_alarm)
    if len(mc) < total:
        rng = random.Random()
        band = (pe.next_band(cands[mc[-1].word_id].band, bool(mc[-1].correct)) if mc
                else pe.start_band(score.p))
        yes_ids = {i.word_id for i in yesno if not i.is_pseudo and i.answer == "yes"}
        target = pe.pick_mc_word(band, _by_band(cands), yes_ids, {i.word_id for i in mc}, rng)
        if target is not None:
            item = PlacementItem(session_id=s.id, word_id=target.word_id, stage="mc")
            db.add(item)
            db.commit()
            options = pe.make_options(target, list(cands.values()), rng)
            return PlacementStep(
                stage="mc", false_alarm_note=not score.reliable,
                question=McQuestion(item_id=item.id, lemma=target.lemma, number=len(mc) + 1,
                                    total=total,
                                    options=[OptionOut(id=str(o.word_id), text=o.meaning)
                                             for o in options]),
            )

    # Finished: store the estimate, and give a logged-in user their known words as cards.
    answered = [i for i in mc if i.answer is not None]
    p, n = pe.combine(score, (pe.McAnswer(cands[i.word_id].band, bool(i.correct))
                              for i in answered))
    s.estimate, s.estimate_low, s.estimate_high = pe.estimate(p, n)
    s.finished_at = utcnow()
    added = (_add_known_cards(db, s.user_id, _known(items))
             if s.user_id is not None and score.reliable else 0)
    db.commit()
    return PlacementStep(stage="done", false_alarm_note=not score.reliable,
                         result=_result(s, items, cands, added))


@router.post("/{session_id}/claim", response_model=PlacementResult,
             responses={**NOT_FOUND, 401: {"description": "not_authenticated"},
                        409: {"description": "already_claimed | placement_unfinished"}})
def claim_placement(session_id: int, body: ClaimIn, db: DbDep,
                    user: CurrentUser) -> PlacementResult:
    """Attach a finished guest result to the logged-in user (right after sign-up)."""
    s = db.get(PlacementSession, session_id)
    if s is None or s.guest_token is None or not secrets.compare_digest(s.guest_token,
                                                                        body.guest_token):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "placement_not_found")
    if s.user_id is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "already_claimed")
    if s.finished_at is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "placement_unfinished")
    items = _items(db, s.id)
    cands = _candidates(db)
    s.user_id = user.id
    reliable = _score([i for i in items if i.stage == "yesno"], cands).reliable
    added = _add_known_cards(db, user.id, _known(items)) if reliable else 0
    db.commit()
    return _result(s, items, cands, added)
