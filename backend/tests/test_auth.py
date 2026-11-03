from fastapi.testclient import TestClient

from app.main import create_app
from app.migrate import upgrade_head

CREDS = {"username": "Sara_99", "password": "correct horse"}


def test_register_login_me_logout(client):
    r = client.post("/auth/register", json=CREDS)
    assert r.status_code == 201
    body = r.json()
    assert body["username"] == "sara_99"
    assert body["daily_goal"] == 20 and body["theme"] == "system"
    assert "password_hash" not in body and "password" not in body

    assert client.get("/me").json()["id"] == body["id"]  # register logs in

    assert client.post("/auth/logout").status_code == 204
    assert client.get("/me").status_code == 401

    r = client.post("/auth/login", json=CREDS)
    assert r.status_code == 200
    assert client.get("/me").json()["username"] == "sara_99"

    r = client.patch("/me", json={"daily_goal": 35, "theme": "dark"})
    assert r.status_code == 200
    assert client.get("/me").json() == r.json()
    assert r.json()["daily_goal"] == 35 and r.json()["theme"] == "dark"
    assert r.json()["audio_autoplay"] is False
    assert client.patch("/me", json={"audio_autoplay": True}).json()["audio_autoplay"] is True


def test_onboarding_flag(client):
    assert client.post("/auth/register", json=CREDS).json()["onboarded"] is False
    r = client.patch("/me", json={"study_bank": "ngsl", "study_lesson": 3, "daily_goal": 10,
                                  "onboarded": True})
    assert r.status_code == 200 and r.json()["onboarded"] is True
    assert r.json()["study_bank"] == "ngsl" and r.json()["study_lesson"] == 3
    assert client.patch("/me", json={"onboarded": False}).status_code == 422  # one-way
    assert client.patch("/me", json={"theme": "dark"}).json()["onboarded"] is True


def test_cookie_flags(client):
    cookie = client.post("/auth/register", json=CREDS).headers["set-cookie"]
    assert cookie.startswith("vb_session=")
    assert "HttpOnly" in cookie
    assert "SameSite=lax" in cookie
    assert "Secure" not in cookie


def test_cookie_secure_from_settings(settings):
    upgrade_head(settings.database_url)
    app = create_app(settings.model_copy(update={"cookie_secure": True}))
    with TestClient(app, base_url="https://testserver") as c:
        assert "Secure" in c.post("/auth/register", json=CREDS).headers["set-cookie"]


def test_wrong_password(client):
    client.post("/auth/register", json=CREDS)
    client.post("/auth/logout")
    r = client.post("/auth/login", json={**CREDS, "password": "wrong password"})
    assert r.status_code == 401
    assert r.json()["detail"] == "bad_credentials"
    assert "set-cookie" not in r.headers
    assert client.get("/me").status_code == 401


def test_unknown_user_same_error(client):
    r = client.post("/auth/login", json={"username": "nobody", "password": "whatever1"})
    assert r.status_code == 401 and r.json()["detail"] == "bad_credentials"


def test_duplicate_username_case_insensitive(client):
    assert client.post("/auth/register", json=CREDS).status_code == 201
    r = client.post("/auth/register", json={**CREDS, "username": "SARA_99"})
    assert r.status_code == 409
    assert r.json()["detail"] == "username_taken"


def test_register_validation(client):
    assert client.post("/auth/register", json={"username": "ab", "password": "longenough"}
                       ).status_code == 422
    assert client.post("/auth/register", json={"username": "سارا", "password": "longenough"}
                       ).status_code == 422
    assert client.post("/auth/register", json={"username": "sara", "password": "short"}
                       ).status_code == 422


def test_login_rate_limit(client):
    bad = {"username": "nobody", "password": "whatever1"}
    for _ in range(5):
        assert client.post("/auth/login", json=bad).status_code == 401
    r = client.post("/auth/login", json=bad)
    assert r.status_code == 429
    assert r.json()["detail"] == "rate_limited"
    assert int(r.headers["retry-after"]) >= 1


def test_tampered_cookie_rejected(client):
    client.post("/auth/register", json=CREDS)
    client.cookies.set("vb_session", client.cookies["vb_session"] + "x")
    assert client.get("/me").status_code == 401
