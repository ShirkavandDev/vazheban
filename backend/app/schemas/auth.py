from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Theme = Literal["system", "light", "dark"]
StudyBank = Literal["auto", "504", "ngsl"]


class RegisterIn(BaseModel):
    username: str = Field(pattern=r"^[A-Za-z0-9_.-]{3,32}$")
    password: str = Field(min_length=8, max_length=128)

    @field_validator("username")
    @classmethod
    def _lower(cls, v: str) -> str:
        return v.lower()


class LoginIn(BaseModel):
    username: str = Field(max_length=32)
    password: str = Field(max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    daily_goal: int
    theme: Theme
    study_bank: StudyBank
    study_lesson: int | None
    onboarded: bool  # false until the first bank + daily goal choice (F12)
    audio_autoplay: bool
    sound_effects: bool
    created_at: datetime


class MePatch(BaseModel):
    daily_goal: int | None = Field(default=None, ge=1, le=200)
    theme: Theme | None = None
    study_bank: StudyBank | None = None
    study_lesson: int | None = Field(default=None, ge=1, le=42)
    audio_autoplay: bool | None = None
    sound_effects: bool | None = None
    onboarded: Literal[True] | None = None  # marks onboarding done; can't be undone
