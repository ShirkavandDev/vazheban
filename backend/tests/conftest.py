from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.migrate import upgrade_head

WORDS_SMALL = Path(__file__).parent / "fixtures" / "words_small.json"


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        _env_file=None,
        database_url=f"sqlite:///{(tmp_path / 'test.db').as_posix()}",
        secret_key="test-secret-key-that-is-long-enough-for-hs256",
        audio_dir=tmp_path / "no-audio",
    )


@pytest.fixture
def app(settings: Settings):
    upgrade_head(settings.database_url)  # tests run against the real migration
    return create_app(settings)


@pytest.fixture
def db(app):
    with app.state.sessionmaker() as session:
        yield session


@pytest.fixture
def client(app):
    with TestClient(app) as c:
        yield c
