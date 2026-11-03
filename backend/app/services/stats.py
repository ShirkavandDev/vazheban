"""Day boundaries (Tehran time), daily activity and streaks. Pure."""
from collections import Counter
from collections.abc import Iterable
from datetime import UTC, date, datetime, time, timedelta, timezone

TEHRAN = timezone(timedelta(hours=3, minutes=30))  # Iran has had no DST since 2022


def local_date(dt: datetime) -> date:
    return dt.astimezone(TEHRAN).date()


def day_start(now: datetime) -> datetime:
    """UTC instant of the start of `now`'s Tehran day."""
    return datetime.combine(local_date(now), time(), TEHRAN).astimezone(UTC)


def day_end(now: datetime) -> datetime:
    return day_start(now) + timedelta(days=1)


def activity(review_times: Iterable[datetime]) -> dict[date, int]:
    """Reviews per Tehran day."""
    return dict(Counter(local_date(t) for t in review_times))


def streak(days: Iterable[date], today: date) -> int:
    """Consecutive days with reviews, ending today (or yesterday, if today has none yet)."""
    active = set(days)
    d = today if today in active else today - timedelta(days=1)
    count = 0
    while d in active:
        count += 1
        d -= timedelta(days=1)
    return count
