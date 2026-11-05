"""SRS rules (PLAN §2.5), pure functions."""
import random
from datetime import UTC, datetime, timedelta
from itertools import pairwise
from types import SimpleNamespace

from app.services import srs, stats

NOW = datetime(2026, 11, 3, 12, tzinfo=UTC)


def test_again_requeues_3_to_5_later():
    rng = random.Random(0)
    offsets = {srs.requeue_offset(1, [], rng) for _ in range(50)}
    assert offsets == {3, 4, 5}


def test_requeue_until_good_or_easy_once():
    assert srs.requeue_offset(3, []) is None  # Good on a fresh card: done
    assert srs.requeue_offset(2, []) is None  # Hard without an earlier Again: done
    assert srs.requeue_offset(2, [1]) is not None  # Hard after Again: again later
    assert srs.requeue_offset(2, [1, 2]) is not None
    assert srs.requeue_offset(2, [1, 3]) is None  # Again was already cleared by Good
    assert srs.requeue_offset(3, [1, 2]) is None


def test_mastered_rule():
    assert srs.is_mastered(60, [3, 3, 4])
    assert srs.is_mastered(120, [1, 1, 3, 3, 4])  # only the last 3 count
    assert not srs.is_mastered(59.9, [3, 3, 4])
    assert not srs.is_mastered(80, [3, 2, 4])  # a Hard among the last 3
    assert not srs.is_mastered(80, [3, 4])  # fewer than 3 reviews
    assert not srs.is_mastered(None, [3, 3, 3])


def test_review_and_intervals():
    card = srs.new_card(7, NOW)
    intervals = srs.next_intervals(card, NOW)
    assert list(intervals) == ["again", "hard", "good", "easy"]
    assert intervals["again"] <= intervals["hard"] <= intervals["good"] <= intervals["easy"]
    assert intervals["again"] >= 86400  # no sub-day learning steps
    assert card.last_review is None  # previews don't touch the card

    reviewed, log = srs.review(card, 3, NOW, 1200)
    assert (reviewed.due - NOW).total_seconds() == intervals["good"]
    assert log.rating == 3 and reviewed.last_review == NOW
    assert srs.card_columns(reviewed)["state"] == "review"


def test_retrievability_is_the_librarys_and_decays():
    card, _ = srs.review(srs.new_card(1, NOW), 3, NOW)
    assert srs.retrievability(card, NOW) == srs.SCHEDULER.get_card_retrievability(card, NOW) == 1
    r = [srs.retrievability(card, NOW + timedelta(days=d)) for d in (1, 2, 7, 30)]
    assert r == sorted(r, reverse=True) and r[-1] < 0.9
    curve = srs.decay_curve()
    assert curve[0] == (0.0, 1.0)
    assert [r for _, r in curve] == sorted((r for _, r in curve), reverse=True)


def test_build_queue_order_and_caps():
    due = [SimpleNamespace(id=i, due=NOW - timedelta(days=d)) for i, d in ((1, 1), (2, 5), (3, 2))]
    got_due, got_new = srs.build_queue(due, [10, 11, 12, 13], daily_goal=5, new_today=3)
    assert [c.id for c in got_due] == [2, 3, 1]  # oldest due first
    assert got_new == [10, 11]  # 5 − 3 started today
    many = [SimpleNamespace(due=NOW)] * 60
    got_due, got_new = srs.build_queue(many, [1, 2], daily_goal=20, new_today=0)
    assert len(got_due) == srs.SESSION_CAP and got_new == []


def test_new_quota_with_extra_words():
    assert srs.new_quota(5, 5, 0) == 0  # goal met
    assert srs.new_quota(5, 5, 0, extra=1) == 1  # "learn one more"
    assert srs.new_quota(5, 7, 0, extra=5) == 5  # past the goal: extra counts from here
    assert srs.new_quota(5, 2, 0, extra=5) == 8  # what's left of the goal, plus extra
    assert srs.new_quota(5, 0, 48, extra=10) == 2  # still within the session cap


def test_field_state():
    assert srs.field_state(NOW, 100, None, NOW) == "due"
    later = NOW + timedelta(days=1)
    assert srs.field_state(later, 100, NOW, NOW) == "mastered"
    assert srs.field_state(later, 3, None, NOW) == "learning"
    assert srs.field_state(later, 30, None, NOW) == "review"


def test_history_points_sawtooth():
    reviews = [(NOW, 2.0), (NOW + timedelta(days=3), 10.0)]
    points = srs.history_points(reviews, NOW + timedelta(days=40))
    assert points[0] == (NOW, 1.0)
    first = [r for t, r in points if t <= NOW + timedelta(days=3)]
    assert first[-2] < 1 and first[-1] == 1.0  # decays, then jumps back at the review
    second = [r for t, r in points if t >= NOW + timedelta(days=3)][1:]
    assert second == sorted(second, reverse=True)
    assert len(points) <= 2 * 32


def test_tehran_days_and_streak():
    late = datetime(2026, 11, 3, 21, 0, tzinfo=UTC)  # 00:30 on Nov 4 in Tehran
    assert str(stats.local_date(late)) == "2026-11-04"
    assert stats.day_start(late) == datetime(2026, 11, 3, 20, 30, tzinfo=UTC)
    today = stats.local_date(NOW)
    days = [today - timedelta(days=d) for d in (1, 2, 3, 5)]
    assert stats.streak(days, today) == 3  # today has none yet: count from yesterday
    assert stats.streak([today, *days], today) == 4
    assert stats.streak([today - timedelta(days=2)], today) == 0


def test_vocab_trend():
    today = stats.local_date(NOW)
    assert stats.vocab_trend([], [], today) == []
    exam = NOW - timedelta(days=10)
    learned = [NOW - timedelta(days=d) for d in (20, 5, 1)]  # the first is before the exam
    trend = dict(stats.vocab_trend([(exam, 1000)], learned, today))
    assert min(trend) == today - timedelta(days=20) and max(trend) == today
    assert trend[today - timedelta(days=15)] == 1  # before the exam: only learned words
    assert trend[today - timedelta(days=10)] == 1000  # the exam re-measures
    assert trend[today - timedelta(days=5)] == 1001 and trend[today] == 1002
    long = stats.vocab_trend([], [NOW - timedelta(days=400)], today, max_points=60)
    assert len(long) <= 60 and long[-1] == (today, 1)
    assert len({(b[0] - a[0]).days for a, b in pairwise(long)}) == 1  # even spacing
