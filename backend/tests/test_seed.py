import json

from sqlalchemy import select

from app.models import BankWord, Word, WordBank
from app.seed import counts, seed
from tests.conftest import WORDS_SMALL


def _bank_rows(db):
    return sorted(db.execute(select(WordBank.slug, Word.lemma, BankWord.lesson, BankWord.position)
                             .join(WordBank).join(Word)).all())


def test_seed_is_idempotent(db):
    first = seed(db, WORDS_SMALL)
    assert first == {"words": 6, "word_banks": 2, "bank_words": 7}
    rows = _bank_rows(db)
    ids = dict(db.execute(select(Word.lemma, Word.id)).all())

    assert seed(db, WORDS_SMALL) == first
    assert _bank_rows(db) == rows
    assert dict(db.execute(select(Word.lemma, Word.id)).all()) == ids  # ids are stable


def test_seed_updates_changed_entries(db, tmp_path):
    seed(db, WORDS_SMALL)
    entries = json.loads(WORDS_SMALL.read_text(encoding="utf-8"))
    entries[0]["fa_meanings"] = ["واگذاشتن"]
    entries[0]["banks"] = [{"slug": "504", "lesson": 3, "position": 7}]
    changed = tmp_path / "words.json"
    changed.write_text(json.dumps(entries, ensure_ascii=False), encoding="utf-8")

    assert counts(db) == seed(db, changed)
    db.expire_all()
    word = db.scalar(select(Word).where(Word.lemma == "abandon"))
    assert word.fa_meanings == ["واگذاشتن"]
    assert ("504", "abandon", 3, 7) in _bank_rows(db)


def test_seed_overlap_word_in_both_banks(db):
    seed(db, WORDS_SMALL)
    assert {r[0] for r in _bank_rows(db) if r[1] == "time"} == {"504", "ngsl"}
    titles = dict(db.execute(select(WordBank.slug, WordBank.title_fa)).all())
    assert titles["ngsl"] == "واژه‌های پرکاربرد NGSL"
