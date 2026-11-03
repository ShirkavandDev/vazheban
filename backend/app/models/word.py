from sqlalchemy import JSON, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class Word(Base):
    __tablename__ = "words"

    id: Mapped[int] = mapped_column(primary_key=True)
    lemma: Mapped[str] = mapped_column(String(64), unique=True)
    pos: Mapped[str] = mapped_column(String(32))
    ipa: Mapped[str | None] = mapped_column(String(128))
    audio_url: Mapped[str | None] = mapped_column(String(255))
    fa_meanings: Mapped[list[str]] = mapped_column(JSON)
    en_definition: Mapped[str | None] = mapped_column(Text)
    example_en: Mapped[str | None] = mapped_column(Text)
    example_fa: Mapped[str | None] = mapped_column(Text)
    family: Mapped[list[str]] = mapped_column(JSON, default=list)
    freq_rank: Mapped[int] = mapped_column(index=True)


class WordBank(Base):
    __tablename__ = "word_banks"

    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(32), unique=True)
    title_fa: Mapped[str] = mapped_column(String(128))
    licence: Mapped[str] = mapped_column(String(128))


class BankWord(Base):
    __tablename__ = "bank_words"

    bank_id: Mapped[int] = mapped_column(
        ForeignKey("word_banks.id", ondelete="CASCADE"), primary_key=True
    )
    word_id: Mapped[int] = mapped_column(
        ForeignKey("words.id", ondelete="CASCADE"), primary_key=True, index=True
    )
    lesson: Mapped[int | None]  # 504: lesson 1–42, ngsl: level 1–7
    position: Mapped[int]  # 1-based, within the lesson

    word: Mapped[Word] = relationship(lazy="joined")
