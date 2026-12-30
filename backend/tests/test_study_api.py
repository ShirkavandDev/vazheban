"""Study queue, reviews, stats, Memory Field and card history over HTTP."""
from datetime import UTC, datetime, timedelta

import pytest
from fsrs import Card, State
from sqlalchemy import select

from app.models import ReviewLog, User, UserCard, Word
from app.seed import seed
from app.services import srs
from tests.conftest import WORDS_SMALL


@pytest.fixture
def seeded(db):
    seed(db, WORDS_SMALL)


def word_id(db, lemma: str) -> int:
    return db.scalar(select(Word.id).where(Word.lemma == lemma))


def test_study_needs_login(client):
    assert client.get("/study/queue").status_code == 401
    assert client.get("/stats/memory-field").status_code == 401


def test_queue_new_words_follow_bank_and_goal(user_client, seeded):
    q = user_client.get("/study/queue").json()
    lemmas = [i["word"]["lemma"] for i in q["items"]]
    assert lemmas[:2] == ["time", "get"]  # auto: by frequency
    assert all(i["is_new"] and i["card_id"] is None for i in q["items"])
    assert set(q["items"][0]["intervals"]) == {"again", "hard", "good", "easy"}

    user_client.patch("/me", json={"study_bank": "504", "study_lesson": 1, "daily_goal": 2})
    q = user_client.get("/study/queue").json()
    assert [i["word"]["lemma"] for i in q["items"]] == ["abandon", "keen"]
    assert q["new_count"] == 2 and q["items"][0]["word"]["banks"][0]["slug"] == "504"


def test_again_requeues_in_session_then_good_clears(user_client, seeded, db):
    wid = word_id(db, "abandon")
    r = user_client.post("/study/review", json={"word_id": wid, "rating": 1, "elapsed_ms": 900})
    assert r.status_code == 200
    first = r.json()
    assert 3 <= first["requeue_in"] <= 5
    assert first["state"] == "learning" and not first["mastered"]

    r = user_client.post("/study/review", json={"word_id": wid, "rating": 2})
    assert r.json()["requeue_in"] is not None  # Hard, still not Good since the Again
    r = user_client.post("/study/review", json={"word_id": wid, "rating": 3})
    assert r.json()["requeue_in"] is None
    assert r.json()["card_id"] == first["card_id"]

    card = db.get(UserCard, first["card_id"])
    assert card.reps == 3 and card.lapses == 0  # Again on a brand-new card isn't a lapse
    logs = db.scalars(select(ReviewLog).where(ReviewLog.user_card_id == card.id)).all()
    assert [log.rating for log in logs] == [1, 2, 3] and logs[-1].stability == card.stability

    q = user_client.get("/study/queue").json()  # now due tomorrow: not in today's queue
    assert "abandon" not in [i["word"]["lemma"] for i in q["items"]]
    new_today = q["new_today"]
    assert new_today == 1


def test_unknown_word_404(user_client, seeded):
    r = user_client.post("/study/review", json={"word_id": 99999, "rating": 3})
    assert r.status_code == 404 and r.json()["detail"] == "word_not_found"


def make_old_card(db, lemma: str, stability: float, passes: int) -> UserCard:
    """A card last reviewed long ago with `passes` Good reviews in its log."""
    user = db.scalar(select(User))
    now = datetime.now(UTC)
    last = now - timedelta(days=int(stability))
    card = Card(card_id=1, state=State.Review, step=None, stability=stability, difficulty=4.0,
                last_review=last, due=last + timedelta(days=int(stability)))
    row = UserCard(user_id=user.id, word_id=word_id(db, lemma), reps=passes, lapses=0,
                   created_at=last - timedelta(days=30 * passes), **srs.card_columns(card))
    db.add(row)
    db.flush()
    for k in range(passes):
        db.add(ReviewLog(user_card_id=row.id, user_id=user.id, rating=3,
                         reviewed_at=last - timedelta(days=30 * (passes - k - 1)),
                         stability=stability))
    db.commit()
    return row


def test_mastered_rule_end_to_end(user_client, seeded, db):
    row = make_old_card(db, "keen", stability=70, passes=2)
    r = user_client.post("/study/review", json={"word_id": row.word_id, "rating": 3}).json()
    assert r["stability"] >= 60 and r["mastered"] and r["newly_mastered"]
    assert r["state"] == "mastered"

    r = user_client.post("/study/review", json={"word_id": row.word_id, "rating": 1}).json()
    assert not r["mastered"] and 3 <= r["requeue_in"] <= 5
    db.expire_all()
    card = db.get(UserCard, row.id)
    assert card.mastered_at is None and card.lapses == 1


def test_mastered_needs_three_passes(user_client, seeded, db):
    row = make_old_card(db, "keen", stability=70, passes=1)
    r = user_client.post("/study/review", json={"word_id": row.word_id, "rating": 4}).json()
    assert r["stability"] >= 60 and not r["mastered"]


def test_memory_field_points_move_down_with_time(user_client, seeded, db):
    for lemma, rating in (("time", 3), ("get", 4), ("suggest", 2)):
        user_client.post("/study/review", json={"word_id": word_id(db, lemma), "rating": rating})
    now = datetime.now(UTC)

    def field(days: int) -> dict[str, dict]:
        at = (now + timedelta(days=days)).isoformat()
        body = user_client.get("/stats/memory-field", params={"at": at}).json()
        return {p["lemma"]: p for p in body["points"]}

    soon, later = field(2), field(30)
    assert set(soon) == {"time", "get", "suggest"}
    for lemma in soon:
        assert later[lemma]["retrievability"] < soon[lemma]["retrievability"] <= 1
        assert later[lemma]["days_since_review"] > soon[lemma]["days_since_review"]
        assert later[lemma]["state"] == "due"
    body = user_client.get("/stats/memory-field").json()
    assert body["curve"][0] == {"x": 0.0, "r": 1.0} and len(body["curve"]) > 20


def test_card_history_sawtooth(user_client, seeded, db):
    row = make_old_card(db, "jealous", stability=10, passes=2)
    user_client.post("/study/review", json={"word_id": row.word_id, "rating": 3})
    h = user_client.get(f"/cards/{row.id}/history").json()
    assert len(h["reviews"]) == 3
    review_times = {r["at"] for r in h["reviews"]}
    segment: list[float] = []
    for p in h["points"]:
        if p["at"] in review_times and segment:  # a review: R jumps back to 1
            assert segment == sorted(segment, reverse=True)
            segment = []
        segment.append(p["r"])
    assert h["points"][-1]["at"] >= h["due"]
    assert user_client.get("/cards/99999/history").status_code == 404


def test_overview_counts_and_streak(user_client, seeded, db):
    user_client.post("/study/review", json={"word_id": word_id(db, "time"), "rating": 3})
    row = make_old_card(db, "keen", stability=70, passes=0)
    now = datetime.now(UTC)
    for days in (1, 2):  # back-dated reviews make a 3-day streak with today
        db.add(ReviewLog(user_card_id=row.id, user_id=row.user_id, rating=3,
                         reviewed_at=now - timedelta(days=days)))
    db.add(ReviewLog(user_card_id=row.id, user_id=row.user_id, rating=3,
                     reviewed_at=now - timedelta(days=5)))
    db.commit()

    o = user_client.get("/stats/overview").json()
    assert o["streak_days"] == 3
    assert o["reviews_today"] == 1 and o["new_today"] == 1
    assert o["total"] == 2 and o["learning"] == 1 and o["review"] == 1 and o["mastered"] == 0
    assert o["due_today"] == 1  # the old card is overdue
    assert sum(d["count"] for d in o["activity"]) == 4
    assert o["estimate_history"] == []


def test_overview_trend_and_bank_progress(user_client, seeded, db):
    row = make_old_card(db, "keen", stability=70, passes=1)  # learned 70 days ago
    db.add(UserCard(user_id=row.user_id, word_id=word_id(db, "time"), reps=0, lapses=0,
                    known_from_placement=True, **srs.card_columns(srs.new_card(1, datetime.now(UTC)))))
    db.commit()
    o = user_client.get("/stats/overview").json()
    assert o["vocab_trend"][-1]["size"] == 1 and o["vocab_trend"][0]["size"] == 1
    assert len(o["vocab_trend"]) <= 60
    banks = {b["slug"]: b for b in o["banks"]}
    total = sum(b["total"] for b in banks.values())
    assert total >= 6 and all(b["lesson"] is None for b in banks.values())
    assert sum(b["started"] for b in banks.values()) >= 2
    assert sum(b["learned"] for b in banks.values()) >= 1
    assert all(sum(x["total"] for x in b["lessons"]) == b["total"] for b in banks.values())


def test_learn_more_beyond_the_daily_goal(user_client, seeded, db):
    user_client.patch("/me", json={"study_bank": "504", "daily_goal": 1})
    first = user_client.get("/study/queue").json()
    assert [i["word"]["lemma"] for i in first["items"]] == ["abandon"]
    assert first["more_available"] is True
    user_client.post("/study/review", json={"word_id": word_id(db, "abandon"), "rating": 3})

    q = user_client.get("/study/queue").json()  # goal met: nothing new without asking
    assert q["items"] == [] and q["new_today"] == 1 and q["more_available"] is True
    q = user_client.get("/study/queue", params={"extra": 1}).json()
    assert [i["word"]["lemma"] for i in q["items"]] == ["keen"]
    q = user_client.get("/study/queue", params={"extra": 20}).json()
    assert len(q["items"]) == 3 and q["more_available"] is False  # the bank has 4 words
    assert user_client.get("/study/queue", params={"extra": 99}).status_code == 422


def test_my_words_lists_cards_with_state(user_client, seeded, db):
    assert user_client.get("/me/words").json() == []
    user_client.post("/study/review", json={"word_id": word_id(db, "abandon"), "rating": 3})
    user_client.post("/study/review", json={"word_id": word_id(db, "keen"), "rating": 1})
    words = user_client.get("/me/words").json()
    assert {w["lemma"] for w in words} == {"abandon", "keen"}
    keen = next(w for w in words if w["lemma"] == "keen")
    assert keen["state"] == "learning" and keen["due_today"] is False  # Again: due tomorrow
    assert keen["maturity"] == "learning"
    assert keen["reps"] == 1 and 0 < keen["retrievability"] <= 1
    assert keen["fa_meanings"] == ["مشتاق"]


def test_repeated_review_id_is_stored_once(user_client, seeded, db):
    """A retry after a lost reply must not move the FSRS schedule a second time."""
    wid = word_id(db, "abandon")
    body = {"word_id": wid, "rating": 1, "review_id": "a" * 32}
    first = user_client.post("/study/review", json=body).json()
    again = user_client.post("/study/review", json=body)
    assert again.status_code == 200
    assert again.json()["due"] == first["due"]
    assert again.json()["stability"] == first["stability"]
    assert again.json()["requeue_in"] is not None  # still comes back in this session

    card = db.get(UserCard, first["card_id"])
    assert card.reps == 1
    assert len(db.scalars(select(ReviewLog).where(ReviewLog.user_card_id == card.id)).all()) == 1

    # A new id is a new review; so are requests without one.
    user_client.post("/study/review", json={**body, "rating": 3, "review_id": "b" * 32})
    user_client.post("/study/review", json={"word_id": wid, "rating": 3})
    db.expire_all()
    assert db.get(UserCard, first["card_id"]).reps == 3


def test_simultaneous_duplicate_falls_back_to_the_stored_review(user_client, seeded, db,
                                                                monkeypatch):
    """Both requests pass the first lookup; the unique index stops the second one."""
    from app.routers import study

    body = {"word_id": word_id(db, "abandon"), "rating": 3, "review_id": "c" * 32}
    first = user_client.post("/study/review", json=body).json()
    real, calls = study._saved_review, []

    def blind_once(*args):
        calls.append(1)
        return None if len(calls) == 1 else real(*args)

    monkeypatch.setattr(study, "_saved_review", blind_once)
    r = user_client.post("/study/review", json=body)
    assert r.status_code == 200 and r.json()["due"] == first["due"]
    assert len(calls) == 2
    assert db.get(UserCard, first["card_id"]).reps == 1
