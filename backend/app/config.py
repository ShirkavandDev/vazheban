"""Settings from environment variables (and an optional backend/.env file)."""
import warnings
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BACKEND_DIR.parent
DEV_SECRET = "dev-insecure-secret-change-me"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    database_url: str = f"sqlite:///{(BACKEND_DIR / 'vazheban.db').as_posix()}"
    secret_key: str = DEV_SECRET
    cookie_secure: bool = False  # true only when served over HTTPS
    cookie_name: str = "vb_session"
    session_days: int = 30
    root_path: str = ""  # "/api" behind nginx, which strips the prefix
    words_json: Path = REPO_DIR / "data" / "build" / "words.json"
    audio_dir: Path = REPO_DIR / "data" / "build" / "audio"
    pseudowords_json: Path = REPO_DIR / "data" / "build" / "pseudowords.json"
    login_rate_per_min: int = 5


@lru_cache
def get_settings() -> Settings:
    settings = Settings()
    if settings.secret_key == DEV_SECRET:
        warnings.warn("SECRET_KEY is the dev default; set it in production.", stacklevel=2)
    return settings
