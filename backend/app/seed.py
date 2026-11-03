"""Load data/build/words.json into words, word_banks and bank_words. Safe to run again.

    uv run python -m app.seed [path/to/words.json]

Runs `alembic upgrade head` first. Words are upserted by lemma and never deleted (user cards may
point at them); each seeded bank's word list is replaced, so order/lesson changes are picked up.
"""
import json
import sys
from pathlib import Path

from sqlalchemy import delete, func, insert, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import make_engine, make_sessionmaker
from app.migrate import upgrade_head
from app.models import BankWord, Word, WordBank

BANKS = {  # slug → (title_fa, licence)
    "504": ("۵۰۴ واژهٔ ضروری", "فقط فهرست واژه"),
    "ngsl": ("واژه‌های پرکاربرد NGSL", "CC BY-SA 4.0"),
}
WORD_FIELDS = ("pos", "ipa", "audio_url", "fa_meanings", "en_definition", "example_en",
               "example_fa", "family", "freq_rank")


def seed(session: Session, path: Path) -> dict[str, int]:
    entries = json.loads(path.read_text(encoding="utf-8"))

    words = {w.lemma: w for w in session.scalars(select(Word))}
    for e in entries:
        word = words.get(e["lemma"])
        if word is None:
            word = words[e["lemma"]] = Word(lemma=e["lemma"])
            session.add(word)
        for field in WORD_FIELDS:
            setattr(word, field, e.get(field, [] if field == "family" else None))

    banks = {b.slug: b for b in session.scalars(select(WordBank))}
    seeded = sorted({ref["slug"] for e in entries for ref in e["banks"]})
    for slug in seeded:
        title, licence = BANKS.get(slug, (slug, ""))
        bank = banks.get(slug)
        if bank is None:
            bank = banks[slug] = WordBank(slug=slug)
            session.add(bank)
        bank.title_fa, bank.licence = title, licence
    session.flush()  # assigns ids

    session.execute(delete(BankWord).where(BankWord.bank_id.in_([banks[s].id for s in seeded])))
    rows = [
        {"bank_id": banks[ref["slug"]].id, "word_id": words[e["lemma"]].id,
         "lesson": ref.get("lesson"), "position": ref["position"]}
        for e in entries for ref in e["banks"]
    ]
    if rows:
        session.execute(insert(BankWord), rows)
    session.commit()
    return counts(session)


def counts(session: Session) -> dict[str, int]:
    return {model.__tablename__: session.scalar(select(func.count()).select_from(model))
            for model in (Word, WordBank, BankWord)}


def main() -> None:
    settings = get_settings()
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else settings.words_json
    upgrade_head(settings.database_url)
    engine = make_engine(settings.database_url)
    with make_sessionmaker(engine)() as session:
        result = seed(session, path)
    engine.dispose()
    print(f"Seeded from {path}: " + ", ".join(f"{k}={v}" for k, v in result.items()))


if __name__ == "__main__":
    main()
