from datetime import datetime

from sqlalchemy import JSON, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime, utcnow


class UserCard(Base):
    __tablename__ = "user_cards"
    __table_args__ = (
        UniqueConstraint("user_id", "word_id"),
        Index("ix_user_cards_user_due", "user_id", "due"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    word_id: Mapped[int] = mapped_column(ForeignKey("words.id"))
    fsrs_card: Mapped[dict] = mapped_column(JSON)  # fsrs.Card.to_dict()
    due: Mapped[datetime] = mapped_column(UTCDateTime)
    stability: Mapped[float | None]
    difficulty: Mapped[float | None]
    state: Mapped[str] = mapped_column(String(16))  # fsrs state: learning | review | relearning
    reps: Mapped[int] = mapped_column(default=0)
    lapses: Mapped[int] = mapped_column(default=0)
    known_from_placement: Mapped[bool] = mapped_column(default=False)
    last_review: Mapped[datetime | None] = mapped_column(UTCDateTime)
    mastered_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class ReviewLog(Base):
    __tablename__ = "review_logs"
    __table_args__ = (
        Index("ix_review_logs_user_time", "user_id", "reviewed_at"),
        Index("uq_review_logs_user_review_id", "user_id", "review_id", unique=True),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_card_id: Mapped[int] = mapped_column(
        ForeignKey("user_cards.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    rating: Mapped[int]  # 1 again · 2 hard · 3 good · 4 easy
    reviewed_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    elapsed_ms: Mapped[int | None]
    stability: Mapped[float | None]  # card state right after this review (for the history chart)
    difficulty: Mapped[float | None]
    review_id: Mapped[str | None] = mapped_column(String(36))  # client's idempotency key
