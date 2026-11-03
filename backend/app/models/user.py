from datetime import datetime

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base, UTCDateTime, utcnow


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(32), unique=True)  # stored lowercased
    password_hash: Mapped[str] = mapped_column(String(255))
    daily_goal: Mapped[int] = mapped_column(default=20)
    theme: Mapped[str] = mapped_column(String(10), default="system")  # system | light | dark
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
