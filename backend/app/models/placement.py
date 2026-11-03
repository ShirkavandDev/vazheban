from datetime import datetime

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime, utcnow


class PlacementSession(Base):
    __tablename__ = "placement_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    guest_token: Mapped[str | None] = mapped_column(String(64), unique=True)
    estimate: Mapped[int | None]
    estimate_low: Mapped[int | None]
    estimate_high: Mapped[int | None]
    false_alarm_rate: Mapped[float | None]
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(UTCDateTime)


class PlacementItem(Base):
    __tablename__ = "placement_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("placement_sessions.id", ondelete="CASCADE"), index=True
    )
    word_id: Mapped[int | None] = mapped_column(ForeignKey("words.id"))  # null for pseudowords
    pseudo: Mapped[str | None] = mapped_column(String(64))  # the pseudoword itself
    is_pseudo: Mapped[bool] = mapped_column(default=False)
    stage: Mapped[str] = mapped_column(String(16))  # yesno | mc
    answer: Mapped[str | None] = mapped_column(String(64))
    correct: Mapped[bool | None]
