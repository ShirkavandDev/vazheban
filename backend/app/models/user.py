from datetime import datetime

from sqlalchemy import String, false, true
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime, utcnow


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(32), unique=True)  # stored lowercased
    password_hash: Mapped[str] = mapped_column(String(255))
    daily_goal: Mapped[int] = mapped_column(default=20)
    theme: Mapped[str] = mapped_column(String(10), default="system")  # system | light | dark
    # where new words come from: auto (by frequency, after placement) | 504 | ngsl
    study_bank: Mapped[str] = mapped_column(String(16), default="auto", server_default="auto")
    study_lesson: Mapped[int | None]  # first lesson (504) / level (ngsl) to take new words from
    # pronounce each new card face in a study session (F13)
    audio_autoplay: Mapped[bool] = mapped_column(default=False, server_default=false())
    # short chimes on right/wrong answers in exams
    sound_effects: Mapped[bool] = mapped_column(default=True, server_default=true())
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    # set when the user finished onboarding (bank + daily goal, F12)
    onboarded_at: Mapped[datetime | None] = mapped_column(UTCDateTime)

    @property
    def onboarded(self) -> bool:
        return self.onboarded_at is not None
