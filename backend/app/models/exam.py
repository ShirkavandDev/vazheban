from datetime import datetime

from sqlalchemy import JSON, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime, utcnow


class Exam(Base):
    """A self-test on the learner's own words. Grading happens on the server (services/exam.py)."""

    __tablename__ = "exams"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    scope: Mapped[str] = mapped_column(String(16))  # all | weak | recent | retry
    mode: Mapped[str] = mapped_column(String(16))  # mixed | meaning | word | listen | spell
    total: Mapped[int]
    correct: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(UTCDateTime)


class ExamItem(Base):
    __tablename__ = "exam_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    exam_id: Mapped[int] = mapped_column(ForeignKey("exams.id", ondelete="CASCADE"), index=True)
    position: Mapped[int]  # 1-based
    word_id: Mapped[int] = mapped_column(ForeignKey("words.id"))
    kind: Mapped[str] = mapped_column(String(16))  # meaning | word | listen | blank | spell
    prompt: Mapped[dict] = mapped_column(JSON)  # what the question shows (see schemas/exam.py)
    options: Mapped[list | None] = mapped_column(JSON)  # option texts; null for spell
    answer: Mapped[str] = mapped_column(String(64))  # option index, or the lemma for spell
    given: Mapped[str | None] = mapped_column(String(64))
    correct: Mapped[bool | None]
    typo: Mapped[bool] = mapped_column(default=False)  # spell: right word, one letter off
    elapsed_ms: Mapped[int | None]
    answered_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
