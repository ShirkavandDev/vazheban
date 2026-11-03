"""The demo learner (app.demo_seed): realistic history through the real scheduler."""
import random
from datetime import UTC, datetime

from sqlalchemy import select

from app.demo_seed import demo_seed, simulate
from app.models import ReviewLog, UserCard
from app.seed import seed
from tests.conftest import WORDS_SMALL

NOW = datetime(2026, 11, 4, 12, tzinfo=UTC)


def test_simulation_looks_like_a_real_learner():
    sims = simulate(list(range(1, 61)), days=75, now=NOW, rng=random.Random(7))
    assert len(sims) == 60
    for sim in sims:
        times = [t for t, *_ in sim.logs]
        assert times == sorted(times) and times[-1] < NOW
        assert sim.card.last_review == times[-1]
    reviews = sum(len(s.logs) for s in sims)
    due = sum(s.card.due <= NOW for s in sims)
    mastered = sum(s.mastered_at is not None for s in sims)
    assert reviews / len(sims) >= 4
    assert 1 <= due < 30 and mastered >= 1
    assert any(r == 1 for s in sims for _, r, *_ in s.logs)  # some forgetting happens
    assert {round(s.card.stability) for s in sims} != {round(sims[0].card.stability)}


def test_simulation_is_deterministic():
    a = simulate([1, 2, 3], 30, NOW, random.Random(1))
    b = simulate([1, 2, 3], 30, NOW, random.Random(1))
    assert [s.logs for s in a] == [s.logs for s in b]


def test_demo_user_can_log_in_and_see_the_field(client, db):
    seed(db, WORDS_SMALL)
    result = demo_seed(db, "demo", "demo-password", cards=6, days=40, seed=3)
    again = demo_seed(db, "demo", "demo-password", cards=6, days=40, seed=3)  # replaces it
    assert result["cards"] == again["cards"] == 6
    assert len(db.scalars(select(UserCard.id)).all()) == 6  # the first run's cards are gone

    assert client.post("/auth/login", json={"username": "demo", "password": "demo-password"}).status_code == 200
    field = client.get("/stats/memory-field").json()
    assert len(field["points"]) == 6
    card_id = field["points"][0]["card_id"]
    history = client.get(f"/cards/{card_id}/history").json()
    logs = db.scalars(select(ReviewLog).where(ReviewLog.user_card_id == card_id)).all()
    assert len(history["reviews"]) == len(logs) >= 2
    assert all(log.stability is not None for log in logs)
