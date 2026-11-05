"""Self-test exams on the learner's own words. Question building and grading live in
services/exam.py; this module stores exams and answers."""
import random
from datetime import timedelta
from pathlib import PurePosixPath

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import utcnow
from app.models import Exam, ExamItem, User, UserCard, Word
from app.schemas.exam import (
    ExamAnswerIn,
    ExamAnswerOut,
    ExamCreate,
    ExamOut,
    ExamPrompt,
    ExamQuestion,
    ExamResultItem,
    ExamResultOut,
    ExamsOverview,
    ExamSummary,
    ExamWordOut,
    ReviewWrongOut,
)
from app.services import exam as ex
from app.services import srs
from app.services.auth import CurrentUser, DbDep, SettingsDep

router = APIRouter(prefix="/exams", tags=["exams"])
AUTH = {401: {"description": "not_authenticated"}}
NOT_FOUND = {404: {"description": "exam_not_found"}}
HISTORY = 20


def _studied(user: User):
    """The learner's cards that can be asked: reviewed at least once or known from placement."""
    return select(UserCard).where(UserCard.user_id == user.id, UserCard.last_review.is_not(None))


def _exam_word(w: Word) -> ex.ExamWord:
    return ex.ExamWord(w.id, w.lemma, w.pos, w.freq_rank, tuple(w.fa_meanings), w.ipa,
                       w.audio_url, w.example_en, w.example_fa, tuple(w.family))


def _pool(db: Session) -> list[ex.ExamWord]:
    """Every word with a meaning, as distractor material (a few thousand small rows)."""
    rows = db.execute(select(Word.id, Word.lemma, Word.pos, Word.freq_rank, Word.fa_meanings)).all()
    return [ex.ExamWord(i, lemma, pos, rank, tuple(fa)) for i, lemma, pos, rank, fa in rows if fa]


def _exam(db: Session, exam_id: int, user: User) -> Exam:
    exam = db.get(Exam, exam_id)
    if exam is None or exam.user_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "exam_not_found")
    return exam


def _word_out(word: Word, card_id: int | None) -> ExamWordOut:
    return ExamWordOut(word_id=word.id, card_id=card_id, lemma=word.lemma,
                       fa_meanings=word.fa_meanings[:3])


def _card_ids(db: Session, user: User, word_ids: list[int]) -> dict[int, int]:
    return dict(db.execute(select(UserCard.word_id, UserCard.id).where(
        UserCard.user_id == user.id, UserCard.word_id.in_(word_ids))).all())


@router.get("", response_model=ExamsOverview, responses=AUTH)
def exams_overview(user: CurrentUser, db: DbDep) -> ExamsOverview:
    now = utcnow()
    studied = _studied(user).subquery()
    eligible = db.scalar(select(func.count()).select_from(studied))
    recent = db.scalar(select(func.count()).select_from(studied).where(
        studied.c.known_from_placement.is_(False),
        studied.c.created_at >= now - timedelta(days=ex.RECENT_DAYS)))
    finished = list(db.scalars(
        select(Exam).where(Exam.user_id == user.id, Exam.finished_at.is_not(None))
        .order_by(Exam.finished_at.desc(), Exam.id.desc()).limit(HISTORY)))
    best = run = 0
    last_exam = None
    for exam_id, correct in db.execute(
            select(ExamItem.exam_id, ExamItem.correct)
            .where(ExamItem.exam_id.in_([e.id for e in finished]))
            .order_by(ExamItem.exam_id, ExamItem.position)):
        run = (run if exam_id == last_exam else 0) + 1 if correct else 0
        last_exam = exam_id
        best = max(best, run)
    return ExamsOverview(
        eligible=eligible, recent=recent, min_words=ex.MIN_WORDS, best_streak=best,
        history=[ExamSummary(id=e.id, scope=e.scope, mode=e.mode, total=e.total,
                             correct=e.correct, finished_at=e.finished_at) for e in finished])


@router.post("", response_model=ExamOut, status_code=status.HTTP_201_CREATED,
             responses={**AUTH, 409: {"description": "not_enough_words"}})
def create_exam(body: ExamCreate, user: CurrentUser, db: DbDep) -> ExamOut:
    """A new exam: `size` of the learner's words picked by `scope`, or exactly `word_ids`."""
    rng = random.Random()
    now = utcnow()
    query = _studied(user)
    if body.word_ids:
        query = query.where(UserCard.word_id.in_(body.word_ids))
    cards = list(db.scalars(query))
    if len(cards) < (1 if body.word_ids else ex.MIN_WORDS):
        raise HTTPException(status.HTTP_409_CONFLICT, "not_enough_words")
    if body.word_ids:
        chosen = rng.sample(cards, len(cards))
    else:
        chosen = ex.choose_targets(
            cards, body.scope, body.size, rng,
            recall=lambda c: srs.retrievability(srs.load(c.fsrs_card), now),
            created=lambda c: (not c.known_from_placement, c.created_at))
    words = {w.id: w for w in db.scalars(select(Word).where(
        Word.id.in_([c.word_id for c in chosen])))}
    targets = [_exam_word(words[c.word_id]) for c in chosen if words[c.word_id].fa_meanings]
    questions = ex.build_exam(targets, _pool(db), body.mode, rng)

    exam = Exam(user_id=user.id, scope="retry" if body.word_ids else body.scope, mode=body.mode,
                total=len(questions), created_at=now)
    db.add(exam)
    db.flush()
    items = [ExamItem(exam_id=exam.id, position=i, word_id=q.word_id, kind=q.kind,
                      prompt=q.prompt, options=q.options, answer=q.answer)
             for i, q in enumerate(questions, 1)]
    db.add_all(items)
    db.commit()
    return ExamOut(
        id=exam.id, scope=exam.scope, mode=body.mode, total=exam.total,
        questions=[ExamQuestion(item_id=it.id, position=it.position, kind=it.kind,
                                prompt=ExamPrompt(**it.prompt), options=it.options)
                   for it in items])


@router.post("/{exam_id}/answers", response_model=ExamAnswerOut,
             responses={**AUTH, **NOT_FOUND, 409: {"description": "already_answered"}})
def answer_exam(exam_id: int, body: ExamAnswerIn, user: CurrentUser, db: DbDep) -> ExamAnswerOut:
    """Grade one answer at once, so the page can show right/wrong straight away."""
    exam = _exam(db, exam_id, user)
    item = db.get(ExamItem, body.item_id)
    if item is None or item.exam_id != exam.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "exam_not_found")
    if item.answered_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "already_answered")
    now = utcnow()
    item.correct, item.typo = ex.grade(item.kind, item.answer, body.answer)
    item.given = body.answer.strip()[:64]
    item.elapsed_ms = body.elapsed_ms
    item.answered_at = now
    exam.correct += item.correct
    db.flush()
    answered = db.scalar(select(func.count()).select_from(ExamItem).where(
        ExamItem.exam_id == exam.id, ExamItem.answered_at.is_not(None)))
    finished = answered == exam.total
    if finished:
        exam.finished_at = now
    word = db.get(Word, item.word_id)
    card_id = _card_ids(db, user, [item.word_id]).get(item.word_id)
    db.commit()
    return ExamAnswerOut(item_id=item.id, correct=item.correct, typo=item.typo,
                         answer=item.answer, word=_word_out(word, card_id), answered=answered,
                         score=exam.correct, total=exam.total, finished=finished)


@router.get("/{exam_id}/items/{item_id}/audio", response_class=FileResponse,
            responses={**AUTH, **NOT_FOUND})
def exam_audio(exam_id: int, item_id: int, user: CurrentUser, db: DbDep,
               settings: SettingsDep) -> FileResponse:
    """The pronunciation for a listening question, under a name that doesn't give it away."""
    exam = _exam(db, exam_id, user)
    item = db.get(ExamItem, item_id)
    word = db.get(Word, item.word_id) if item is not None and item.exam_id == exam.id else None
    path = (settings.audio_dir / PurePosixPath(word.audio_url).name
            if word is not None and word.audio_url else None)
    if path is None or not path.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "exam_not_found")
    return FileResponse(path, media_type="audio/mpeg",
                        headers={"Cache-Control": "private, max-age=3600"})


@router.get("/{exam_id}", response_model=ExamResultOut, responses={**AUTH, **NOT_FOUND})
def exam_result(exam_id: int, user: CurrentUser, db: DbDep) -> ExamResultOut:
    exam = _exam(db, exam_id, user)
    items = list(db.scalars(select(ExamItem).where(ExamItem.exam_id == exam.id)
                            .order_by(ExamItem.position)))
    words = {w.id: w for w in db.scalars(select(Word).where(
        Word.id.in_([it.word_id for it in items])))}
    cards = _card_ids(db, user, list(words))

    def given(it: ExamItem) -> str | None:
        if it.given is None or it.options is None:
            return it.given
        return it.options[int(it.given)] if it.given.isdigit() and int(it.given) < len(
            it.options) else None

    return ExamResultOut(
        id=exam.id, scope=exam.scope, mode=exam.mode, total=exam.total, correct=exam.correct,
        created_at=exam.created_at, finished_at=exam.finished_at,
        items=[ExamResultItem(item_id=it.id, position=it.position, kind=it.kind,
                              word=_word_out(words[it.word_id], cards.get(it.word_id)),
                              given=given(it), correct=it.correct, typo=it.typo)
               for it in items])


@router.post("/{exam_id}/review-wrong", response_model=ReviewWrongOut,
             responses={**AUTH, **NOT_FOUND})
def review_wrong(exam_id: int, user: CurrentUser, db: DbDep) -> ReviewWrongOut:
    """Bring the words missed in this exam into today's review (due now). FSRS handles the
    early review normally; nothing else about the card changes."""
    exam = _exam(db, exam_id, user)
    now = utcnow()
    wrong = select(ExamItem.word_id).where(ExamItem.exam_id == exam.id,
                                           ExamItem.correct.is_(False))
    cards = list(db.scalars(select(UserCard).where(
        UserCard.user_id == user.id, UserCard.word_id.in_(wrong), UserCard.due > now)))
    for card in cards:
        fsrs_card = srs.load(card.fsrs_card)
        fsrs_card.due = now
        card.fsrs_card = fsrs_card.to_dict()
        card.due = now
    db.commit()
    return ReviewWrongOut(moved=len(cards))

