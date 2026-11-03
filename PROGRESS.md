# Progress log

## Confirmed decisions
All confirmed 2026-11-03 (PLAN.md Part 0).
- Hosting: own Iranian VPS (Ubuntu 24.04), no cloud accounts. DB: SQLite everywhere (WAL).
- Login: username + password only (no email, no reset). Budget: all free; only GitHub account.
- D1 Name: واژه‌بان (Vazheban). Tagline: هر واژه، درست پیش از فراموشی
- D2 Stack: FastAPI + Next.js (TS) + SQLite.
- D3 SRS: FSRS via `fsrs` package.
- D4 Mastered (تثبیت‌شده) = stability ≥ 60 d AND last 3 reviews passed; failed cards repeat in-session.
- D5 Movie clips: YouGlish widget (lazy) + PlayPhrase/Yarn deep links. No PlayPhrase embedding.
- D6 Placement: Yes/No with ~60 real + 20 pseudowords, then adaptive MC (12–15 items, "نمی‌دانم").
- D7 Banks: 504 (word list + lesson grouping only), NGSL 2,809 in 7 levels (CC BY-SA), "My words".
- D8 Meanings: VahidN/EnglishToPersianDictionaries + dictionaryapi.dev (audio downloaded at build
  time, served locally); Claude-written curated layer for the 504 words, spot-checked by the user.
- D9 Extras: P1 Memory Field, sawtooth history, Jalali streak heatmap, guest mode, dark mode;
  P2 Fa→En typing, PWA.
- D10 Promo: Remotion + Playwright capture + librosa beat-sync; one render per music track.
- D11 Docs: English, 3–10 pages Markdown + Mermaid in docs/.
- D12 Hosting: nginx + systemd (FastAPI, Next.js), plain HTTP on VPS IP (HTTPS later).

## Status
| Session | Status | Notes |
|---|---|---|
| S0 | ✅ | Setup: skeleton, .gitignores, tools, skills |

### S0 notes
- Built the folder skeleton from PLAN §3.3 (empty files only, no code yet). Added .gitignores for
  the root, backend, frontend, data, data/sources and promo.
- Tools: Python 3.12.10, uv 0.13.7, Node 26.13.0, npm 12.2.1, git 2.56.0, ffmpeg 9.0.2 (winget).
- Skills: frontend-design and ponytail (plugins), plus handoff and unslop (project skills).
- Both music tracks are in promo/public/.

## Next session
S1 — Data pipeline (PLAN.md Part 5, prompt "S1")

## Known issues / TODO
- Shells started before the S0 PATH fix still find ImageMagick's ffmpeg 4.2.3. Restart the
  terminal and `claude`.
- An old global node 17.4 was moved to %APPDATA%
pm-stale-backup (safe to delete later).
- data/build/audio/ is committed for now. S1 decides whether the mp3s are gitignored or committed.
