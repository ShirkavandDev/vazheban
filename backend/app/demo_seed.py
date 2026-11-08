"""A demo learner with realistic review history, so the Memory Field has something to show.

    uv run python -m app.demo_seed [--cards 60] [--days 75] [--username demo] [--seed 7]

--username defaults to env DEMO_USERNAME, else "demo" (the promo capture uses a Persian name).

Replaces the user if it exists (password: env DEMO_PASSWORD, default "demo-vazheban"). Needs
the words seeded first (app.seed). Every review goes through the real fsrs scheduler: the
simulated learner remembers a card with the library's own retrievability at review time,
reviews a little late now and then, and repeats an Again card later in the same session.
"""
import argparse
import os
import random
from dataclasses import dataclass, field
from datetime import datetime, timedelta

from fsrs import Card
from sqlalchemy import delete, insert, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import make_engine, make_sessionmaker, utcnow
from app.migrate import upgrade_head
from app.models import BankWord, ReviewLog, User, UserCard, WordBank
from app.services import srs
from app.services.auth import hash_password
from app.services.stats import day_start

DEFAULT_PASSWORD = "demo-vazheban"


@dataclass
class SimCard:
    word_id: int
    created_at: datetime
    card: Card
    logs: list[tuple[datetime, int, float, float]] = field(default_factory=list)
    lapses: int = 0
    mastered_at: datetime | None = None

    def rate(self, rating: int, at: datetime, rng: random.Random) -> None:
        if rating == 1 and self.card.last_review is not None:
            self.lapses += 1
        self.card, _ = srs.review(self.card, rating, at, rng.randint(2_000, 12_000))
        self.logs.append((at, rating, self.card.stability, self.card.difficulty))
        mastered = srs.is_mastered(self.card.stability, [r for _, r, _, _ in self.logs])
        self.mastered_at = (self.mastered_at or at) if mastered else None


def _session_time(day: datetime, rng: random.Random) -> datetime:
    """A study session some time between 08:00 and 23:00 Tehran on that day."""
    return day + timedelta(hours=rng.uniform(8, 23))


def simulate(word_ids: list[int], days: int, now: datetime,
             rng: random.Random) -> list[SimCard]:
    """New words arrive over the first ~85% of the period (more early on, a few rest days);
    each card is then reviewed around its due date until `now`."""
    today = day_start(now)
    start_days = sorted(int(days * 0.85 * rng.random() ** 1.4) for _ in word_ids)
    cards = []
    for word_id, ago in zip(word_ids, reversed(start_days), strict=True):
        first = _session_time(today - timedelta(days=days - ago), rng)
        first = min(first, now - timedelta(hours=1))
        sim = SimCard(word_id, first, srs.new_card(word_id, first))
        knack = rng.gauss(0, 0.08)  # some words stick better than others

        # first sight: mostly not known yet
        sim.rate(rng.choices((1, 2, 3, 4), (35, 20, 40, 5))[0], first, rng)
        at = first
        while True:
            if sim.logs[-1][1] == 1:  # Again → back in the same session, then Good/Hard
                at += timedelta(minutes=rng.uniform(3, 12))
                sim.rate(rng.choices((2, 3), (30, 70))[0], at, rng)
            late = rng.choices((0, 1, 2, 5), (60, 22, 12, 6))[0] * rng.random()
            due_day = day_start(sim.card.due + timedelta(days=late))
            at = max(_session_time(due_day, rng), at + timedelta(hours=1))
            if at >= now:
                break
            recall = srs.retrievability(sim.card, at) + knack
            if rng.random() < recall:
                sim.rate(rng.choices((2, 3, 4), (15, 70, 15))[0], at, rng)
            else:
                sim.rate(1, at, rng)
        cards.append(sim)
    return cards


def demo_seed(db: Session, username: str, password: str, cards: int, days: int,
              seed: int, now: datetime | None = None) -> dict[str, int]:
    now = now or utcnow()
    rng = random.Random(seed)
    word_ids = list(db.scalars(
        select(BankWord.word_id).join(WordBank, WordBank.id == BankWord.bank_id)
        .where(WordBank.slug == "504").order_by(BankWord.lesson, BankWord.position)
        .limit(cards)))
    if len(word_ids) < cards:  # small databases (tests): top up from any bank
        word_ids += list(db.scalars(select(BankWord.word_id).distinct()
                                    .where(BankWord.word_id.not_in(word_ids))
                                    .limit(cards - len(word_ids))))
    if not word_ids:
        raise SystemExit("No words in the database: run `uv run python -m app.seed` first.")

    db.execute(delete(User).where(User.username == username))  # cascades to cards and logs
    user = User(username=username, password_hash=hash_password(password), daily_goal=10,
                study_bank="504", study_lesson=1, created_at=now - timedelta(days=days + 1),
                onboarded_at=now - timedelta(days=days + 1))
    db.add(user)
    db.flush()

    sims = simulate(word_ids, days, now, rng)
    logs = []
    for sim in sims:
        row = UserCard(user_id=user.id, word_id=sim.word_id, reps=len(sim.logs),
                       lapses=sim.lapses, mastered_at=sim.mastered_at, created_at=sim.created_at,
                       **srs.card_columns(sim.card))
        db.add(row)
        db.flush()
        logs += [{"user_card_id": row.id, "user_id": user.id, "rating": rating, "reviewed_at": at,
                  "elapsed_ms": None, "stability": s, "difficulty": d}
                 for at, rating, s, d in sim.logs]
    db.execute(insert(ReviewLog), logs)
    db.commit()
    return {
        "cards": len(sims),
        "reviews": len(logs),
        "due_now": sum(s.card.due <= now for s in sims),
        "mastered": sum(s.mastered_at is not None for s in sims),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--cards", type=int, default=60)
    parser.add_argument("--days", type=int, default=75)
    parser.add_argument("--username", default=os.environ.get("DEMO_USERNAME", "demo"))
    parser.add_argument("--seed", type=int, default=7)
    args = parser.parse_args()

    settings = get_settings()
    upgrade_head(settings.database_url)
    password = os.environ.get("DEMO_PASSWORD", DEFAULT_PASSWORD)
    engine = make_engine(settings.database_url)
    with make_sessionmaker(engine)() as db:
        result = demo_seed(db, args.username, password, args.cards, args.days, args.seed)
    engine.dispose()
    print(f"Demo user '{args.username}' (password from DEMO_PASSWORD or '{DEFAULT_PASSWORD}'): "
          + ", ".join(f"{k}={v}" for k, v in result.items()))


if __name__ == "__main__":
    main()
