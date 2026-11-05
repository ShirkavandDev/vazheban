"""Exam engine (services/exam.py) and the /exams routes."""
import random

import pytest
from sqlalchemy import select

from app.models import UserCard, Word
from app.seed import seed
from app.services import exam as ex
from tests.conftest import WORDS_SMALL


def w(i: int, lemma: str, pos: str = "verb", rank: int = 100, meanings=("معنی",), **kw):
    return ex.ExamWord(i, lemma, pos, rank, tuple(meanings), **kw)


POOL = [w(1, "abandon", rank=4000, meanings=("رها کردن", "ترک کردن"), family=("abandoned",),
          audio_url="/audio/abandon.mp3",
          example_en="They abandoned the old car by the road.", example_fa="ماشین را رها کردند."),
        w(2, "suggest", rank=900, meanings=("پیشنهاد کردن",)),
        w(3, "get", rank=61, meanings=("گرفتن",)),
        w(4, "keen", "adjective", 6000, ("مشتاق",)),
        w(5, "jealous", "adjective", 7000, ("حسود",)),
        w(6, "leave", rank=300, meanings=("ترک کردن",)),  # shares a meaning with abandon
        w(7, "time", "noun", 60, ("زمان",))]


def test_blank_sentence_prefers_longest_form():
    assert ex.blank_sentence("They abandoned it.", ("abandon", "abandoned")) == "They _____ it."
    assert ex.blank_sentence("Abandon ship!", ("abandon",)) == "_____ ship!"
    assert ex.blank_sentence("No match here.", ("abandon",)) is None
    assert ex.blank_sentence("bandon", ("abandon",)) is None


def test_distractors_are_plausible_and_never_the_answer():
    rng = random.Random(1)
    target = POOL[0]
    for _ in range(20):
        meanings = ex.pick_distractors(target, POOL, "meaning", rng)
        assert len(meanings) == 3 and len(set(meanings)) == 3
        assert not set(meanings) & set(target.meanings)  # «ترک کردن» (leave) is never offered
        lemmas = ex.pick_distractors(target, POOL, "lemma", rng)
        assert "abandon" not in lemmas and len(set(lemmas)) == 3


def test_questions_have_one_right_option():
    rng = random.Random(2)
    for kind in ("meaning", "word", "listen", "blank"):
        q = ex.make_question(POOL[0], kind, POOL, rng)
        assert len(q.options) == ex.OPTIONS
        right = q.options[int(q.answer)]
        assert right == ("رها کردن" if kind == "meaning" else "abandon")
    blank = ex.make_question(POOL[0], "blank", POOL, rng)
    assert "_____" in blank.prompt["sentence"] and "abandon" not in blank.prompt["sentence"]
    assert ex.make_question(POOL[0], "listen", POOL, rng).prompt == {"audio": True}  # no leak
    spell = ex.make_question(POOL[0], "spell", POOL, rng)
    assert spell.options is None and spell.answer == "abandon"
    assert spell.prompt["first_letter"] == "a" and spell.prompt["length"] == 7


def test_allowed_kinds_and_mixed_variety():
    assert ex.allowed_kinds(POOL[0], "mixed") == list(ex.KINDS)
    assert ex.allowed_kinds(POOL[1], "mixed") == ["meaning", "word", "spell"]  # no audio/example
    assert ex.allowed_kinds(POOL[1], "listen") == ["meaning"]  # can't listen: falls back
    kinds = [q.kind for q in ex.build_exam([POOL[0]] * 10, POOL, "mixed", random.Random(3))]
    assert set(kinds) == set(ex.KINDS) and max(kinds.count(k) for k in ex.KINDS) == 2


@pytest.mark.parametrize(("given", "result"), [
    ("abandon", (True, False)), ("  Abandon. ", (True, False)), ("abandn", (True, True)),
    ("abadnon", (True, True)), ("abandonn", (True, True)), ("abndn", (False, False)),
    ("", (False, False)),
])
def test_grade_spelling(given, result):
    assert ex.grade("spell", "abandon", given) == result


def test_grade_short_words_need_exact_spelling():
    assert ex.grade("spell", "keen", "ken") == (False, False)
    assert ex.grade("meaning", "2", "2") == (True, False)
    assert ex.grade("meaning", "2", "1") == (False, False)


# --- API -------------------------------------------------------------------------------------

@pytest.fixture
def studied(user_client, db):
    """A learner who has studied every word of the small fixture once."""
    seed(db, WORDS_SMALL)
    for word_id in db.scalars(select(Word.id)):
        user_client.post("/study/review", json={"word_id": word_id, "rating": 3})
    return user_client


def right_answer(question: dict, db) -> str:
    """What a perfect learner answers (the test peeks at the stored key)."""
    from app.models import ExamItem
    return db.get(ExamItem, question["item_id"]).answer


def test_exam_needs_studied_words(user_client, db):
    seed(db, WORDS_SMALL)
    overview = user_client.get("/exams").json()
    assert overview["eligible"] == 0 and overview["history"] == []
    r = user_client.post("/exams", json={"size": 5})
    assert r.status_code == 409 and r.json()["detail"] == "not_enough_words"


def test_full_exam_with_feedback_and_history(studied, db):
    assert studied.get("/exams").json()["eligible"] == 6
    exam = studied.post("/exams", json={"size": 5, "mode": "mixed"}).json()
    assert exam["total"] == 5 and len(exam["questions"]) == 5
    assert all("answer" not in q for q in exam["questions"])

    results = []
    for i, q in enumerate(exam["questions"]):
        answer = right_answer(q, db) if i != 2 else ("zzz" if q["kind"] == "spell" else
                                                     str((int(right_answer(q, db)) + 1) % 4))
        r = studied.post(f"/exams/{exam['id']}/answers",
                         json={"item_id": q["item_id"], "answer": answer, "elapsed_ms": 1200})
        assert r.status_code == 200
        results.append(r.json())
    assert [r["correct"] for r in results] == [True, True, False, True, True]
    assert results[-1]["finished"] and results[-1]["score"] == 4
    assert results[2]["word"]["card_id"] is not None

    again = studied.post(f"/exams/{exam['id']}/answers",
                         json={"item_id": exam["questions"][0]["item_id"], "answer": "0"})
    assert again.status_code == 409 and again.json()["detail"] == "already_answered"

    result = studied.get(f"/exams/{exam['id']}").json()
    assert result["correct"] == 4 and result["finished_at"] is not None
    assert [i["correct"] for i in result["items"]] == [True, True, False, True, True]
    overview = studied.get("/exams").json()
    assert overview["history"][0]["id"] == exam["id"] and overview["best_streak"] == 2

    # The missed word comes back in today's review; retrying asks just that word.
    missed = result["items"][2]["word"]
    assert studied.post(f"/exams/{exam['id']}/review-wrong").json() == {"moved": 1}
    queue = studied.get("/study/queue").json()
    assert missed["lemma"] in [i["word"]["lemma"] for i in queue["items"]]
    card = db.get(UserCard, missed["card_id"])
    db.refresh(card)
    assert card.fsrs_card["due"] == card.due.isoformat()
    retry = studied.post("/exams", json={"word_ids": [missed["word_id"]]}).json()
    assert retry["total"] == 1 and retry["scope"] == "retry"


def test_exam_scopes_modes_and_ownership(studied, client, db, settings):
    settings.audio_dir.mkdir()
    (settings.audio_dir / "abandon.mp3").write_bytes(b"ID3")
    spell = studied.post("/exams", json={"size": 3, "mode": "spell", "scope": "weak"}).json()
    assert {q["kind"] for q in spell["questions"]} == {"spell"} and spell["total"] == 3
    assert all(q["options"] is None for q in spell["questions"])
    listen = studied.post("/exams", json={"size": 6, "mode": "listen"}).json()
    # Only abandon has audio in the fixture; the others fall back to «meaning».
    assert sorted(q["kind"] for q in listen["questions"]) == ["listen"] + ["meaning"] * 5
    heard = next(q for q in listen["questions"] if q["kind"] == "listen")
    audio = studied.get(f"/exams/{listen['id']}/items/{heard['item_id']}/audio")
    assert audio.status_code == 200 and audio.headers["content-type"] == "audio/mpeg"
    assert studied.post("/exams", json={"size": 99}).status_code == 422

    client.post("/auth/logout")
    client.post("/auth/register", json={"username": "other", "password": "correct horse"})
    assert client.get(f"/exams/{spell['id']}").status_code == 404
    r = client.post(f"/exams/{spell['id']}/answers",
                    json={"item_id": spell["questions"][0]["item_id"], "answer": "x"})
    assert r.status_code == 404
