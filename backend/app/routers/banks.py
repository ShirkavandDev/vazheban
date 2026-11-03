"""Read-only word banks and words. Public, so guests can browse."""
from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select

from app.models import BankWord, Word, WordBank
from app.schemas.words import BankOut, LessonOut, WordBrief, WordOut
from app.services.auth import DbDep
from app.services.words import word_outs

router = APIRouter(tags=["words"])


@router.get("/banks", response_model=list[BankOut])
def list_banks(db: DbDep) -> list[BankOut]:
    rows = db.execute(
        select(BankWord.bank_id, BankWord.lesson, func.count())
        .group_by(BankWord.bank_id, BankWord.lesson)
        .order_by(BankWord.bank_id, BankWord.lesson)
    ).all()
    lessons: dict[int, list[LessonOut]] = {}
    for bank_id, lesson, count in rows:
        lessons.setdefault(bank_id, []).append(LessonOut(lesson=lesson, word_count=count))
    return [
        BankOut(slug=b.slug, title_fa=b.title_fa, licence=b.licence,
                word_count=sum(x.word_count for x in lessons.get(b.id, [])),
                lessons=lessons.get(b.id, []))
        for b in db.scalars(select(WordBank).order_by(WordBank.id))
    ]


@router.get("/banks/{slug}/words", response_model=list[WordBrief],
            responses={404: {"description": "bank_not_found"}})
def bank_words(slug: str, db: DbDep, lesson: int | None = None) -> list[WordBrief]:
    bank_id = db.scalar(select(WordBank.id).where(WordBank.slug == slug))
    if bank_id is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "bank_not_found")
    query = select(BankWord).where(BankWord.bank_id == bank_id)
    if lesson is not None:
        query = query.where(BankWord.lesson == lesson)
    query = query.order_by(BankWord.lesson, BankWord.position)
    return [
        WordBrief(id=bw.word.id, lemma=bw.word.lemma, pos=bw.word.pos,
                  fa_meanings=bw.word.fa_meanings, lesson=bw.lesson, position=bw.position)
        for bw in db.scalars(query)
    ]


@router.get("/words/{word_id}", response_model=WordOut,
            responses={404: {"description": "word_not_found"}})
def get_word(word_id: int, db: DbDep) -> WordOut:
    word = db.get(Word, word_id)
    if word is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "word_not_found")
    return word_outs(db, [word])[word.id]
