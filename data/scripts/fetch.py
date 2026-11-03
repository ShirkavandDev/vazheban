"""Downloads with a polite rate limit and an on-disk cache. Everything lands in data/sources/."""
import hashlib
import json
import re
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

import truststore

truststore.inject_into_ssl()  # Python's bundled CAs fail on api.github.com here; use the OS store

DATA = Path(__file__).resolve().parents[1]
SOURCES = DATA / "sources"
BUILD = DATA / "build"
CACHE = SOURCES / "wiktionary_cache"
AUDIO = BUILD / "audio"
E2P = SOURCES / "e2p"

E2P_REPO = "https://github.com/VahidN/EnglishToPersianDictionaries.git"
W504_SHA = "012e034f36205201f58ed7575a7c6ee524404cc4"
FILES = {
    "NGSL_12_stats.csv": "https://www.newgeneralservicelist.com/s/NGSL_12_stats.csv",
    "NGSL_12_lemmatized_for_teaching.csv":
        "https://www.newgeneralservicelist.com/s/NGSL_12_lemmatized_for_teaching.csv",
    # raw.githubusercontent.com is not reachable from Iran, the API is
    "504_words.txt": "https://api.github.com/repos/shimodii/504_vocab_json/contents/504_words.txt"
                     f"?ref={W504_SHA}",
}
UA = "vazheban-build/0.1 (student project; https://github.com/)"
_last = 0.0


def get(url: str) -> bytes:
    """GET with ≤ 5 req/s. 404 etc. are raised; 429/5xx and network errors are retried with backoff,
    then stop the build (never cached as "missing")."""
    global _last
    headers = {"User-Agent": UA}
    if "api.github.com" in url:
        headers["Accept"] = "application/vnd.github.raw"
    req = urllib.request.Request(url, headers=headers)
    host = urllib.parse.urlparse(url).hostname
    for attempt in range(6):
        time.sleep(max(0.0, _last + 0.2 - time.monotonic()))
        _last = time.monotonic()
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code != 429 and e.code < 500:
                raise
            err = f"HTTP {e.code}"
            wait = int(e.headers.get("Retry-After") or 0) or 5 * 2 ** attempt
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            err, wait = str(e), 2 ** attempt
        print(f"  {host}: {err}, retrying in {wait}s", flush=True)
        time.sleep(min(wait, 120))
    raise SystemExit(f"{host} kept failing ({err}). If it is a network error turn on your VPN; "
                     "otherwise wait a few minutes. Then rerun: finished work is cached.")


def sources() -> None:
    SOURCES.mkdir(exist_ok=True)
    for name, url in FILES.items():
        if not (SOURCES / name).exists():
            print("download", name)
            (SOURCES / name).write_bytes(get(url))
    if not E2P.exists():
        print("clone", E2P_REPO, "(sparse: Dictionaries/, ~400 MB)")
        # full checkout fails on Windows (paths too long in HowToLoadDictionaries/)
        cmds = [["git", "clone", "--depth", "1", "--filter=blob:none", "--sparse", E2P_REPO, str(E2P)],
                ["git", "-C", str(E2P), "sparse-checkout", "set", "Dictionaries"]]
        for cmd in cmds:
            if subprocess.run(cmd).returncode:
                raise SystemExit(f"git failed: {' '.join(cmd)}. Turn on your VPN, delete {E2P} and rerun.")


def wiktionary(lemmas: list[str]) -> dict[str, str]:
    """Wikitext of the English section of each lemma's Wiktionary page, cached ("" = no entry)."""
    CACHE.mkdir(parents=True, exist_ok=True)
    todo = [w for w in lemmas if not (CACHE / f"{w}.txt").exists()]
    while todo:
        chunk, total = todo[:50], len(todo)  # API limit: 50 titles per request
        print(f"wiktionary: {total} pages to fetch", flush=True)
        body = get("https://en.wiktionary.org/w/api.php?action=query&prop=revisions&rvprop=content"
                   "&rvslots=main&format=json&formatversion=2&titles=" + urllib.parse.quote("|".join(chunk)))
        try:
            pages = {p["title"]: p for p in json.loads(body)["query"]["pages"]}
        except (json.JSONDecodeError, KeyError):
            raise SystemExit(f"Wiktionary sent an unexpected page ({body[:80]!r}). Turn on your VPN and rerun.")
        for w, p in pages.items():
            if p.get("missing") or "revisions" in p:  # else: cut off by the size limit, retry next round
                text = p["revisions"][0]["slots"]["main"]["content"] if "revisions" in p else ""
                en = text.split("==English==", 1)[1] if "==English==" in text else ""
                (CACHE / f"{w}.txt").write_text(re.split(r"\n==[^=]", en)[0], "utf-8")
        todo = [w for w in todo if not (CACHE / f"{w}.txt").exists()]
        if len(todo) == total:
            raise SystemExit(f"Wiktionary returned none of: {chunk[:5]}…")
    return {w: (CACHE / f"{w}.txt").read_text("utf-8") for w in lemmas}


def _noaudio() -> set[str]:
    p = CACHE / "_noaudio.txt"
    return set(p.read_text("utf-8").split()) if p.exists() else set()


def audio(lemma: str, files: list[str]) -> str | None:
    """Download a Commons pronunciation (US first) to build/audio/<lemma>.mp3. Returns its site path."""
    out = AUDIO / f"{lemma}.mp3"
    if out.exists():
        return f"/audio/{lemma}.mp3"
    if not files or lemma in _noaudio():
        return None
    for f in sorted(files, key=lambda f: "-us-" not in f.lower()):
        name = f.strip().replace(" ", "_")
        name = name[0].upper() + name[1:]
        h, q = hashlib.md5(name.encode()).hexdigest(), urllib.parse.quote(name)
        # Commons stores files under md5 prefixes; non-mp3 files have an mp3 transcode next to them
        base = f"https://upload.wikimedia.org/wikipedia/commons/{h[0]}/{h[:2]}/{q}"
        url = base if name.lower().endswith(".mp3") else base.replace("/commons/", "/commons/transcoded/") + f"/{q}.mp3"
        try:
            body = get(url)
        except urllib.error.HTTPError:
            continue
        if body[:3] == b"ID3" or body[:1] == b"\xff":
            AUDIO.mkdir(parents=True, exist_ok=True)
            out.write_bytes(body)
            return f"/audio/{lemma}.mp3"
    with open(CACHE / "_noaudio.txt", "a", encoding="utf-8") as fh:
        fh.write(lemma + "\n")
    return None


