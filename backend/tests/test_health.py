from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app


def test_healthz_ok(client):
    r = client.get("/healthz")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "db": "ok"}


def test_healthz_db_down(tmp_path):
    # A SQLite file inside a directory that doesn't exist can't be opened.
    settings = Settings(
        _env_file=None,
        database_url=f"sqlite:///{(tmp_path / 'missing' / 'x.db').as_posix()}",
        secret_key="test-secret-key-that-is-long-enough-for-hs256",
        audio_dir=tmp_path / "no-audio",
    )
    with TestClient(create_app(settings)) as c:
        r = c.get("/healthz")
    assert r.status_code == 503
    assert r.json()["db"] == "error"


def test_healthz_behind_nginx_root_path(app):
    # Production sets ROOT_PATH=/api and nginx strips the prefix: /api/healthz → /healthz.
    app.root_path = "/api"
    with TestClient(app) as c:
        assert c.get("/healthz").status_code == 200
        assert c.get("/openapi.json").json()["servers"] == [{"url": "/api"}]
