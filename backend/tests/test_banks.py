import pytest

from app.seed import seed
from tests.conftest import WORDS_SMALL


@pytest.fixture
def seeded(db):
    seed(db, WORDS_SMALL)


def test_list_banks(client, seeded):
    banks = {b["slug"]: b for b in client.get("/banks").json()}
    assert set(banks) == {"504", "ngsl"}
    assert banks["504"]["word_count"] == 4
    assert banks["504"]["lessons"] == [{"lesson": 1, "word_count": 3},
                                       {"lesson": 2, "word_count": 1}]
    assert banks["ngsl"]["word_count"] == 3
    assert banks["ngsl"]["licence"] == "CC BY-SA 4.0"


def test_bank_words_by_lesson_in_order(client, seeded):
    r = client.get("/banks/504/words", params={"lesson": 1})
    assert r.status_code == 200
    assert [w["lemma"] for w in r.json()] == ["abandon", "keen", "time"]
    assert r.json()[0]["fa_meanings"] == ["رها کردن", "ترک کردن"]

    all_ngsl = client.get("/banks/ngsl/words").json()
    assert [(w["lesson"], w["lemma"]) for w in all_ngsl] == [(1, "get"), (1, "time"),
                                                             (2, "suggest")]


def test_unknown_bank_404(client, seeded):
    r = client.get("/banks/nope/words")
    assert r.status_code == 404 and r.json()["detail"] == "bank_not_found"


def test_word_detail(client, seeded):
    word_id = client.get("/banks/504/words", params={"lesson": 1}).json()[2]["id"]
    w = client.get(f"/words/{word_id}").json()
    assert w["lemma"] == "time"
    assert w["en_definition"] == "Our own short definition."
    assert w["ipa"] is None and w["family"] == ["times"]
    assert {b["slug"] for b in w["banks"]} == {"504", "ngsl"}
    assert client.get("/words/999999").status_code == 404


def test_openapi_and_docs(client):
    assert client.get("/docs").status_code == 200
    paths = client.get("/openapi.json").json()["paths"]
    for p in ("/auth/register", "/auth/login", "/auth/logout", "/me", "/banks",
              "/banks/{slug}/words", "/words/{word_id}"):
        assert p in paths
