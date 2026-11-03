"""Schema of one entry in data/build/words.json."""
from pydantic import BaseModel, Field


class Bank(BaseModel):
    slug: str  # "504" | "ngsl"
    lesson: int | None = None  # 504: 1–42, ngsl: level 1–7
    position: int  # 1-based, within the lesson


class Word(BaseModel):
    lemma: str
    pos: str
    freq_rank: int = Field(ge=1)
    banks: list[Bank] = Field(min_length=1)
    fa_meanings: list[str] = Field(min_length=1, max_length=3)
    en_definition: str | None = None
    ipa: str | None = None
    audio_url: str | None = None
    example_en: str | None = None
    example_fa: str | None = None
    family: list[str] = []
