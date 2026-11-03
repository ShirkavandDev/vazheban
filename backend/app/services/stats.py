"""Day boundaries (Tehran time), daily activity and streaks. Pure."""
from collections import Counter
from collections.abc import Iterable, Sequence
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


def vocab_trend(exams: Sequence[tuple[datetime, int]], learned: Iterable[datetime], today: date,
                max_points: int = 60) -> list[tuple[date, int]]:
    """Estimated vocabulary size at the end of each sampled Tehran day: the latest placement
    estimate by then, plus words learned in the app after that exam (a new exam re-measures
    everything, so earlier learning is already in its estimate). `learned` = when each studied
    (non-placement) card first reached review maturity. Days run from the first exam or learned
    word to today, at most `max_points` of them, evenly spaced and ending today."""
    exams = sorted(exams)
    learned = sorted(learned)
    starts = [local_date(t) for t in [e[0] for e in exams[:1]] + learned[:1]]
    if not starts:
        return []
    first = min(starts)
    span = (today - first).days
    step = max(1, -(-span // (max_points - 1)))  # ceil
    days = [today - timedelta(days=k * step) for k in range(span // step + 1)][::-1]
    out = []
    for d in days:
        end = datetime.combine(d + timedelta(days=1), time(), TEHRAN)
        exam = next(((t, e) for t, e in reversed(exams) if t < end), None)
        base, since = (exam[1], exam[0]) if exam else (0, None)
        out.append((d, base + sum(1 for t in learned if t < end and (since is None or t > since))))
    return out
