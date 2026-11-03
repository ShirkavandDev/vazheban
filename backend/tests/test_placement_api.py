"""Placement exam over HTTP: guest flow, claim, adaptive Stage 2, validation."""
import pytest
from sqlalchemy import select

from app.models import UserCard, Word
from app.services import placement as pe
from tests.conftest import CREDS

PER_BAND_WORDS = 12


@pytest.fixture
def exam_words(db) -> dict[str, tuple[int, int]]:
    """12 synthetic words per band → {lemma: (word_id, band)}."""
    for band in pe.BANDS:
        for i in range(PER_BAND_WORDS):
            db.add(Word(lemma=f"w{band.no}x{i}", pos="noun" if i % 2 else "verb",
                        freq_rank=band.lo + i, fa_meanings=[f"معنی {band.no}-{i}"], family=[]))
    db.commit()
    return {w.lemma: (w.id, pe.band_of(w.freq_rank)) for w in db.scalars(select(Word))}


def take_exam(client, words, knows_band: int, pseudo_yes: bool):
    """Answer as someone who knows bands 1..knows_band. Returns (session_id, token, last step)."""
    start = client.post("/placement/start")
    assert start.status_code == 201
    body = start.json()
    sid, token = body["session_id"], body["guest_token"]
    assert len(body["items"]) == 60 + pe.PSEUDO_COUNT

    def yes(text: str) -> bool:
        return words[text][1] <= knows_band if text in words else pseudo_yes

    answers = [{"item_id": i["item_id"], "answer": "yes" if yes(i["text"]) else "no"}
               for i in body["items"]]
    step = client.post(f"/placement/{sid}/answers", json={"guest_token": token, "answers": answers})
    assert step.status_code == 200
    step = step.json()
    asked = 0
    while step["stage"] == "mc":
        q = step["question"]
        asked += 1
        assert q["number"] == asked and len(q["options"]) == 4
        word_id, band = words[q["lemma"]]
        assert str(word_id) in [o["id"] for o in q["options"]]
        answer = str(word_id) if band <= knows_band else "idk"
        step = client.post(f"/placement/{sid}/answers", json={
            "guest_token": token, "answers": [{"item_id": q["item_id"], "answer": answer}]}).json()
    assert asked == q["total"]
    return sid, token, step


def test_guest_exam_then_claim(client, db, exam_words):
    sid, token, step = take_exam(client, exam_words, knows_band=3, pseudo_yes=False)
    result = step["result"]
    assert step["stage"] == "done" and not step["false_alarm_note"]
    assert result["estimate"] == 3000 and result["level"] == "intermediate"
    assert result["estimate_low"] <= 3000 <= result["estimate_high"]
    assert result["reliable"] and result["cards_added"] == 0  # guest: nothing stored yet
    assert result["known_words"] == 27  # every "yes" in bands 1–3, none contradicted

    again = client.post(f"/placement/{sid}/answers", json={"guest_token": token, "answers": []})
    assert again.status_code == 409 and again.json()["detail"] == "placement_finished"

    assert client.post(f"/placement/{sid}/claim", json={"guest_token": token}).status_code == 401
    client.post("/auth/register", json=CREDS)
    assert client.post(f"/placement/{sid}/claim",
                       json={"guest_token": "nope"}).status_code == 404
    claimed = client.post(f"/placement/{sid}/claim", json={"guest_token": token})
    assert claimed.status_code == 200 and claimed.json()["cards_added"] == 27
    cards = db.scalars(select(UserCard)).all()
    assert len(cards) == 27 and all(c.known_from_placement for c in cards)
    assert all(c.stability == 30 for c in cards)
    dup = client.post(f"/placement/{sid}/claim", json={"guest_token": token})
    assert dup.status_code == 409 and dup.json()["detail"] == "already_claimed"

    history = client.get("/stats/overview").json()["estimate_history"]
    assert [h["estimate"] for h in history] == [3000]
    queue = client.get("/study/queue").json()  # known words aren't due yet, so all are new
    assert queue["due_count"] == 0
    assert all(exam_words[i["word"]["lemma"]][1] > 1 for i in queue["items"])  # past ½ estimate


def test_user_saying_yes_to_everything(user_client, db, exam_words):
    _, token, step = take_exam(user_client, exam_words, knows_band=7, pseudo_yes=True)
    assert token is None  # logged-in sessions need no token
    assert step["false_alarm_note"]
    result = step["result"]
    assert not result["reliable"] and result["false_alarm_rate"] == 1
    assert result["cards_added"] == 0  # unreliable answers don't become cards


def test_logged_in_perfect_exam_adds_cards(user_client, db, exam_words):
    _, _, step = take_exam(user_client, exam_words, knows_band=7, pseudo_yes=False)
    result = step["result"]
    assert result["estimate"] == result["estimate_high"] == 10_000
    assert result["cards_added"] == 60


def test_validation_and_access(user_client, exam_words):
    body = user_client.post("/placement/start").json()
    sid = body["session_id"]
    partial = [{"item_id": i["item_id"], "answer": "yes"} for i in body["items"][:-1]]
    r = user_client.post(f"/placement/{sid}/answers", json={"answers": partial})
    assert r.status_code == 422 and r.json()["detail"] == "bad_answers"
    bad_value = [{"item_id": i["item_id"], "answer": "maybe"} for i in body["items"]]
    assert user_client.post(f"/placement/{sid}/answers",
                            json={"answers": bad_value}).status_code == 422

    full = [{"item_id": i["item_id"], "answer": "no"} for i in body["items"]]
    q = user_client.post(f"/placement/{sid}/answers", json={"answers": full}).json()["question"]
    wrong_item = [{"item_id": q["item_id"] + 999, "answer": "idk"}]
    r = user_client.post(f"/placement/{sid}/answers", json={"answers": wrong_item})
    assert r.status_code == 409 and r.json()["detail"] == "stage_mismatch"

    user_client.post("/auth/logout")  # someone else can't see a user's session
    r = user_client.post(f"/placement/{sid}/answers", json={"answers": []})
    assert r.status_code == 404 and r.json()["detail"] == "placement_not_found"
