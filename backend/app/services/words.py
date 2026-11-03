"""Full word content (WordOut) for one or many words, with their bank references."""
from collections.abc import Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import BankWord, Word, WordBank
from app.schemas.words import BankRef, WordOut

_FIELDS = [name for name in WordOut.model_fields if name != "banks"]


def word_outs(db: Session, words: Iterable[Word]) -> dict[int, WordOut]:
    """WordOut per word id; bank refs come from one query."""
    words = list(words)
    refs: dict[int, list[BankRef]] = {w.id: [] for w in words}
    rows = db.execute(
        select(BankWord.word_id, WordBank.slug, BankWord.lesson, BankWord.position)
        .join(WordBank, WordBank.id == BankWord.bank_id)
        .where(BankWord.word_id.in_(list(refs)))
        .order_by(BankWord.word_id, WordBank.id)
    ).all()
    for word_id, slug, lesson, position in rows:
        refs[word_id].append(BankRef(slug=slug, lesson=lesson, position=position))
    return {w.id: WordOut(**{f: getattr(w, f) for f in _FIELDS}, banks=refs[w.id]) for w in words}
