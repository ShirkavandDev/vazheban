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
| S1 | ✅ | Data pipeline: words.json (3,000 words), 2,995 mp3s, 60 pseudowords |
| S2 | ✅ | Backend core: models, migration, seed, auth, banks/words API, 17 tests |
| S3 | ✅ | SRS + placement engines, study/placement/stats routes, 50 tests |
| S4 | ✅ | Frontend foundation: tokens, shell, auth pages, /styleguide, 6 e2e + 4 unit tests |
| S5 | ✅ | Placement exam UI: /placement (guest + user), result screen, guest claim; 10 e2e + 8 unit tests |
| S6 | ✅ | Study: onboarding, /study session (flip, ratings, re-queue, summary), YouGlish tab; 12 e2e, 51 backend tests |
| S7 | ✅ | Memory Field /memory (D3 + SVG, slider, Ebbinghaus, weakest list, card drawer), «حافظه‌ی من» sawtooth tab, demo seed; 16 e2e, 18 unit, 54 backend |
| S8 | ✅ | Landing `/`, /dashboard (due CTA, counts, vocab trend, Jalali heatmap, bank progress), /settings; 22 e2e, 22 unit, 56 backend |
| S9 | ✅ | Polish: unslop pass, a11y/responsive audit (axe clean at 360–1280), PWA manifest + icons, smoke e2e, Lighthouse mobile ≥ 90; 24 e2e, 22 unit |
| S10 | ✅ | Curated 504 data: 42 lesson files (meanings, definition, original example + Persian, family) override automatic fields; validator checks; 56 backend, 5 data tests |
| S10b | ✅ | Feedback pass: hydration fix, /words (my words + banks), learn more past the goal, exams (5 kinds, instant feedback + sound), /guide; 74 backend, 30 unit, 28 e2e |
| S11 | ✅ | Live on ArvanCloud VPS (http://IP). deploy/ = nginx, 2 systemd units, env template, idempotent deploy.sh, make-wheels.sh, maintenance page, runbook; `/healthz`; 77 backend |
| S12 | ✅ | promo/ = Remotion 4.0.541 (blank) + 13 Remotion skills; capture/ records 7 clips × desktop/phone via CDP screencast; beats/analyze.py (librosa) → beats-1/2.json |
| S13 | ✅ | promo `Promo` composition (track prop), 8 scenes cut on downbeats; out/vazheban-track1.mp4 (60.0 s), track2.mp4 (69.1 s) |

### S0 notes
- Built the folder skeleton from PLAN §3.3 (empty files only, no code yet). Added .gitignores for
  the root, backend, frontend, data, data/sources and promo.
- Tools: Python 3.12.10, uv 0.13.7, Node 26.13.0, npm 12.2.1, git 2.56.0, ffmpeg 9.0.2 (winget).
- Skills: frontend-design and ponytail (plugins), plus handoff and unslop (project skills).
- Both music tracks are in promo/public/.

### S1 notes
- `uv run python data/scripts/build_words.py` downloads everything once (~1.5 h, mostly Wikimedia's
  rate limit on audio), then rebuilds from cache in ~10 s. `validate.py` passes: 100% Persian
  meaning, 99.7% IPA, 99.8% audio; gaps are in data/build/missing.txt.
- Changed sources: 504 list from shimodii/504_vocab_json (the BumbuKhan repo has no list);
  IPA/POS/definition/audio from Wiktionary + Wikimedia Commons, because dictionaryapi.dev went down
  (and is blocked here). Cache: data/sources/wiktionary_cache/. See data/SOURCES.md.
- 154 basic grammar words (a, the, of, I, can, …) are dropped from NGSL via the editable
  data/curated/exclude.txt; 504 words are never dropped.
- Decision: data/build/ (json + ~60 MB of mp3s) is committed, so the VPS needs no foreign downloads.
- Repo-root pyproject.toml is the data pipeline's uv project (backend/ gets its own in S2).

### S2 notes
- backend/ is its own uv project. All §3.4 tables + Alembic `0001`; `uv run python -m app.seed`
  migrates then upserts (3,000 words, 2 banks, 3,159 links); tests run on the real migration.
- Routes have no `/api` prefix: nginx and the Next dev rewrite must strip it. Set `ROOT_PATH=/api`
  in production so `/api/docs` works. Error `detail`s are codes (`username_taken`, …) for the
  frontend to translate. operationIds are the function names (`login`, `bank_words`, …).
- Login limit is in-memory (one uvicorn process). On the VPS run uvicorn with `--proxy-headers`
  (and `--forwarded-allow-ips 127.0.0.1`) or every user shares nginx's IP.
- `uv run python -m app.export_openapi` → backend/openapi.json (committed, for S4's TS client).
- Not done (by plan): "My words" bank (P1), study/placement routes (S3).

### S3 notes
- `fsrs` 6.3.2 with **no learning steps and no fuzz**: every rating schedules whole days, and
  short-term repeats come from `requeue_in` (3–5 positions) in the `/study/review` response.
  Again re-queues, and so does Hard until a Good/Easy follows the Again. The frontend just obeys.
- API changes vs PLAN §3.5: `/study/review` takes `word_id` (new words get a card on their first
  rating). `/placement/{id}/answers` takes Stage 1 as one batch, then **one** MC answer per call
  (adaptive). Guests send `guest_token` in the body. `/me` has `study_bank`
  (`auto|504|ngsl`) and `study_lesson` for S6 onboarding.
- Migration `0002`: those two user columns plus `review_logs.stability/difficulty`.
- "Today" = Tehran day (+03:30). The queue includes cards due before today's end.
  `/stats/overview` returns 365 days of `activity` for the S8 heatmap.
- `/stats/memory-field` also returns `curve` (library R against t/S) so S7 can draw decay curves
  without the formula. Placement levels are codes (`beginner`…`advanced`); the frontend maps them
  to Persian.

### S4 notes
- Next.js 16.4 + Tailwind 4 in frontend/. Next 16 calls middleware `proxy.ts`. Cache Components is
  on (default): visited routes stay mounted but hidden, so logout does a full page load.
- Fonts (Vazirmatn, Gentium Book Plus for English headwords + IPA) are committed in
  frontend/app/fonts and loaded with next/font/local: next/font/google downloads from Google at
  build time, which would break builds on the VPS.
- Themes are CSS variables per [data-theme] (not light-dark(), which the CSS compiler resolves
  once at :root). The account theme from /me wins; the toggle saves it.
- Commands (frontend/): `npm test` (lib/fa), `npm run e2e` (starts backend + dev server, uses the
  installed Chrome), `npm run api:types` after backend/openapi.json changes.
- The dev DB didn't exist on this PC; run `uv run python -m app.seed` in backend/ once.

### S5 notes
- `/placement` is public (proxy.ts skips it) and runs intro → 80 yes/no → 12–15 MC → result in one
  client component (components/placement/). The API decides guest vs user; the page never calls /me.
- Keys: → «می‌شناسم», ← «نمی‌شناسم» (physical positions in RTL), Backspace = undo, 1–5 in Stage 2
  (Persian digits work too). Stage 1 is sent in one batch; Stage 2 one answer per call.
- Guest flow (F2): finished guest exam → localStorage `vb_guest_placement` → claimed by sign-up
  *or* login → one-time notice on the Today page. The Today page links to /placement.
- No backend changes. Result data shows only right after the exam (there is no GET for a past
  result yet; S8's dashboard can add one if it needs the number).

### S6 notes
- Migration `0003`: `users.onboarded_at`; `/me` has `onboarded`, `PATCH /me {onboarded: true}`
  sets it. `/study` shows the onboarding form (bank auto/504/NGSL level + goal 5/10/20) until then.
- `/study` copies today's queue into a local reducer: optimistic ratings, saves in order in the
  background (2 retries), Again/Hard cards re-inserted where the API's `requeue_in` says,
  summary at the end. Keys: Space flip, 1–4 rate. Today's page CTA now goes to /study.
- «در فیلم‌ها» tab: YouGlish script only loads when the tab opens. On this PC youglish.com loads
  but YouTube doesn't, so the calm note + PlayPhrase/Yarn links show; the playing-video path is
  untested here. Yarn returns 403 to automated checks, so its URL format is unverified by me.
- The card back has «معنی و کاربرد» and «در فیلم‌ها…» tabs; S7 adds «حافظه‌ی من».

### S7 notes
- `uv run python -m app.demo_seed` (in backend/) makes user **demo / demo-vazheban** with 60 cards
  and ~470 reviews simulated through the real fsrs scheduler over 75 days (replaces the user each
  run; `--cards 500 --username demo500` for a performance check). No backend API changes.
- /memory: dots = cards on their own decay curves (x symlog days since review, y recall), slider
  0–30 days with presets, Ebbinghaus toggle, legend with counts, «ضعیف‌ترین‌ها اول» list (below
  the chart at all widths: the shell is max-w-3xl), card drawer (<dialog>) on the memory tab.
- The slider fetches `/stats/memory-field?at=` 150 ms after it settles (state + recall from the
  API); dot heights glide along the library-sampled `curve`. 500 dots in a production build:
  60 fps, p95 18 ms per frame; 4× CPU throttle: 30 fps with ~60–120 ms hitches on click/data.
- The card back's tabs are now معنی و کاربرد / حافظه‌ی من / در فیلم‌ها; `CardBack` is exported.

### S8 notes
- `/` = public landing (hero curve animation, 3 steps, CTA → /placement); signed-in users are
  redirected to `/dashboard` (the old Today page moved there). Landing copy shown to the user and
  accepted at handoff.
- `/stats/overview` adds `vocab_trend` (placement estimate + words learned since, ≤ 60 points) and
  `banks` (per lesson/level: total/started/learned/mastered). Migration `0004`:
  `users.audio_autoplay`; `/settings` saves goal, theme, autoplay instantly (optimistic).
- Heatmap: Saturday-first Jalali weeks, as many as fit (42 desktop, 19 at 390 px). Time axes run
  left → right like S7's charts. Details: docs/notes/S8.md.
- Dashboard hides the placement button after an exam («آزمون دوباره» link instead): S7 TODO done.

### S9 notes
- Unslop (polish mode): headings 600/500 instead of 700, English headwords Gentium 400 (700
  files deleted), quieter rating bar (only «خوب» filled), muted Memory Field curves, saffron dot
  = "repeat" marker. Tab «در فیلم‌ها و گفتار واقعی» → «در فیلم‌ها» (clipped at 390 px).
- Audit (axe WCAG 2.2 AA + tap targets + overflow + focus rings, 9 pages × 360/390/768/1280 ×
  light/dark) is clean. Fixed: unnamed progressbars, 4.0:1 interval text, 42 px logo link.
- Lighthouse mobile (simulated): Accessibility 100 everywhere, Performance 90–96;
  /dashboard is the tight one (90–91). Details and the three perf changes: docs/notes/S9.md.
- PWA (F15): `app/manifest.ts` + icons, no service worker. `e2e/smoke.spec.ts` covers
  signup → placement → one card → /memory.

### S10 notes
- `data/curated/504_lesson_XX.json` (42 files, 504 words): lemma, pos, 1–3 fa_meanings,
  en_definition, one original B1 example_en + example_fa, family. `build_words.py` merges them over
  the automatic fields (curated wins); words.json reports "504 curated".
- `validate.py` fails on: lemma not in that 504 lesson, missing field (empty family allowed),
  example_en without the stem or a family form, Latin/Arabic ي ك ة in Persian, ZWNJ/spacing errors.
- Authoring: write `‌` escapes, then re-dump with `ensure_ascii=False` (real ZWNJ on disk).
  Ezafe after ه is «‌ی» (خانه‌ی), matching the app UI.
- User spot-checked ~180 entries across 6 batches; observant got a third meaning on request.
  NGSL words still use automatic meanings and have no examples.

### S10b notes
- Fixed: hydration mismatch on /dashboard and /settings, and React's "script tag" warning on client
  navigation (`lib/query.ts`: `useClientQuery`, `useHydrated`). Every data hook uses it now.
- /words was a placeholder; now «واژه‌های من» (filter/search/sort, card drawer) and «بانک‌های واژه»
  (per-lesson status, «یادگیری از این درس»). API: `GET /me/words`.
- Learn more: `GET /study/queue?extra=N`, `more_available`; asked at the end of a session and on
  the empty /study page (۱ / ۵ / ۱۰ more). Dashboard links to it when today is done.
- /exam: `GET/POST /exams`, `POST /exams/{id}/answers`, `GET /exams/{id}`, `POST
  /exams/{id}/review-wrong`, per-item audio. Migration `0005` (exams, exam_items,
  users.sound_effects). Exams never change FSRS state unless the user adds missed words to today.
- /guide added; nav has five items. Details: docs/notes/S10b.md.

### S11 notes
- **deploy/README.md is the production runbook** (server, paths, update steps, backups, token
  renewal, rebuild from scratch). Read it for anything server-related.
- Hosting: ArvanCloud cloud server (Iran region), Ubuntu 24.04, 2 vCPU / 2 GB + 2 GB swap,
  login `ssh root@<IP>`. Deployed and working 2026-11-05.
- `sudo bash /srv/vazheban/deploy/deploy.sh`: pull → Python packages → alembic → seed →
  (re)install units + nginx site → restart API → npm ci + build only if `frontend/` changed →
  restart web → health check.
- The VPS can't reach files.pythonhosted.org (timeouts); github, npm, nodejs.org, astral.sh work.
  When backend/uv.lock changes: `bash deploy/make-wheels.sh` on the PC, scp, then deploy with
  `PY_WHEELS=/tmp/vazheban-wheels`. Minimal Ubuntu needed `libatomic1` for Node. git uses a
  fine-grained read-only GitHub token (stored for user `vazheban`; renew when it expires).
- Layout: code /srv/vazheban (user `vazheban`), DB /var/lib/vazheban/vazheban.db (outside git),
  settings in backend/.env (created on first run with a random SECRET_KEY), node + uv in
  /usr/local/bin. Only nginx :80 is public; API/web bind 127.0.0.1.
- `/health` → `/healthz` (also checks the DB, 503 if down); nginx exposes it at `/healthz`.
- The S10b work was uncommitted at the start of S11; committed separately as f8a9c47.

### S12 notes
- promo/ is a blank Remotion project (`npx create-video --yes --blank`), Remotion skills in
  promo/.claude/skills (`npx skills add remotion-dev/skills`, copied; skills-lock.json). They load
  when working on files under promo/. `npm run lint` there = eslint src + capture, tsc.
- `npm run capture` (promo/): Playwright (playwright-core + installed Chrome) on the LOCAL app
  (backend :8000, `next build && next start` :3000 — no dev badge). Clips per device
  (desktop 1920×1080 @1x, phone 390×844 @2x): placement-yesno, placement-mc, placement-result,
  dashboard (scroll + dark switch), memory (slider 0→30→0), study (flip, 🔊, tabs, 3× خوب),
  memory-after. Output public/clips/ (gitignored, ~7 MB) + per-clip event JSON + manifest.json.
- Recording = CDP `Page.startScreencast` JPEGs resampled to exact 30 fps and piped to ffmpeg
  (x264 CRF 16). Not Playwright's recordVideo (soft ~1 Mbit VP8) and not ffmpeg's concat demuxer
  (stretches frames < 1/25 s: a 14 s clip came out 17 s). Headless = no cursor at all.
- Determinism: demo user re-seeded before each device's signed-in clips (study changes it);
  placement answers follow a fixed rule (knows rank ≤ 2200 or 504 lessons ≤ 14, never
  pseudowords); scripted waits; theme forced to light then reset. YouGlish blocked (as in Iran).
- `npm run beats`: music-1 = 136.0 BPM, 62.6 s, 4 sections; music-2 = 89.1 BPM, 174.3 s,
  8 sections. JSON has beats, accent, downbeats (4/4 assumed), sections (+ relative energy), novelty.

### S13 notes
- promo/src: `timeline.ts` (scale Part 6's 72 s storyboard to the track, snap cuts to downbeats),
  `ui/kit.tsx` (beat helpers, device frames, footage crop), `scenes/*` (8 scenes), `Promo.tsx`.
  Inside scenes, text and caption changes land on the nearest beat. Details: docs/notes/S13.md.
- Lengths: track 1 = 60.0 s (music-1 goes silent at 59.95 s), track 2 = 69.1 s (section boundary).
- `npm run stills` / `npm run render` (scripts/render.mjs, port 3170 since the app uses 3000).
  Outputs in promo/out/ (gitignored). Site in the last scene: `http://vazhebaan.ir/` (`--site`).
- Placement scene's count-up is the constant `PLACEMENT_RESULT = 3000` (matches the current phone
  capture); change it if clips are re-captured.
- Feedback pass: track 2 is the chosen version. Learner «نیایش» (`DEMO_USERNAME`), smooth
  frame-stepped Memory Field clip, all footage at 1×, real PlayPhrase "evade" clips with
  subtitles in the movies tab (video-only; YouTube can't play here). Re-capture signed-in clips
  with `npm run capture -- --only dashboard,memory,study --block-youglish`; the movie mp4s
  come from PlayPhrase (see public/movies/movies.json) and aren't in git.
- Lyric sync: track 2 starts 13.3 s into the song (71.7 s video); the yes/no words on the phone
  are the vocabulary words the singer sings, on time (`npm run lyrics` → beats/lyrics-2.json,
  needs the ~145 MB whisper model, cached by Hugging Face on first run).

### S14 notes (2026-12-30)
- Reviews are idempotent: the client sends one `review_id` per rating and reuses it on retries;
  `review_logs` has a unique index on (user_id, review_id) (migration 0006). Before, a lost reply
  plus the automatic retry stored a rating twice. Details: docs/notes/S14.md.
- The study page asks before closing while ratings are unsaved.
- Promo track 3 = the long cut (2:15, six more scenes in `scenes/Long.tsx`):
  `npm run render -- --track 3`. Tracks 1 and 2 are unchanged.
- Added README.md and deploy/UPDATE.md.

## Next session
S14: docs + final review (PLAN.md §S14 prompt).

## Known issues / TODO
- Promo: placement words are drawn randomly by the server, so the result number differs per capture
  (seen 3,000 and 4,900). Fine for a promo; a seed would need a backend change.
- Promo: downbeats assume 4/4 (strongest-accent phase); cuts sit on them, so check by ear once.
- Promo: the QR/address points at vazhebaan.ir, which isn't set up on the VPS yet (plain IP,
  no domain/HTTPS). Point the domain at the server before showing the video, or re-render with
  `--site`.
- Promo: the movies tab shows the "YouGlish didn't load" note in the clips (no VPN here).
- Production: install the nightly DB backup cron if not done yet (deploy/README.md); there is no
  HTTPS/domain yet (COOKIE_SECURE=false).
- FastAPI warns that `FastAPI(root_path=…)` is deprecated (use uvicorn `--root-path`). Works today.
- `/audio` is served only by nginx in production; the dev mount isn't used there.
- Run `uv run python -m app.seed` (or restart the backend) on the VPS/any old DB: migration 0005.
- `uvicorn --reload` on this PC hung after its first reload (old code kept serving, no error).
  If an API change seems ignored, restart the backend without `--reload`.
- Memory Field: a card turns "due" on its whole-day due date while its dot height comes from the
  continuous curve, so a few due dots sit just above the 90% line. Expected; see docs/notes/S7.md.
- The demo user's due count drifts as real days pass; re-run `app.demo_seed` before a demo/promo.
- Verify by hand once: https://getyarn.io/yarn-find?text=abandon shows clips, and with a VPN the
  YouGlish tab plays a video (both unverifiable from this PC).
- Run `uv run python -m app.seed` (or restart the backend) on any DB made before S6: migration 0003.
- NGSL words have no example sentences (only the 504 are curated), so their card back shows
  meanings, definition and family only.
- e2e: the first run after starting the dev server can time out one test while 6 workers compile
  routes at once; a re-run passes. Raise `timeout` or use fewer workers if it gets annoying.
- Reloading /placement mid-exam starts over (progress isn't persisted; it's ~4 minutes).
- Run `uv run python -m app.seed` (or restart the backend) on the VPS/any old DB: migration 0004.
- Autoplay of the first card in a session may be blocked by the browser (no user gesture yet);
  later cards play. Untested on iOS Safari.
- frontend-design plugin is registered for the old folder name `vazheyab`, so it doesn't load
  here (S4 read its SKILL.md from the plugin cache). Reinstall it with project scope in this
  folder if you want it to load automatically.
- /dashboard is at Lighthouse Performance 90–91 (simulated mobile); it is the first page to drop
  below 90 if it grows. Under DevTools throttling /dashboard and /study weren't re-measured after
  the final fixes.
- Hidden <Activity> routes keep their form state (e.g. a typed login password stays in the
  hidden /login form after navigating to /signup until the page reloads). Harmless, but S9 could
  reset the auth forms on hide.
- `npm audit` reports advisories in the scaffold's dev dependencies; not reviewed.
- Some automatic meanings are malformed and now show up as MC options (e.g. «بص ری», «رقابت کن»).
  S10 fixed the 504 words; NGSL still needs a pass in data/curated/ if it bothers you.
- Starlette warns that TestClient's `httpx` is deprecated in favour of `httpx2`; filtered in
  backend/pyproject.toml. Swap when FastAPI's docs do.
- Shells started before the S0 PATH fix still find ImageMagick's ffmpeg 4.2.3. Restart the
  terminal and `claude`.
- An old global node 17.4 was moved to %APPDATA%
pm-stale-backup (safe to delete later).
- Automatic Persian meanings are sometimes wrong or in a bad order (e.g. the → «کتاب آسمانی مسلمانان»,
  keen → «تیزکردن» first). S10's curated layer fixes the 504 words; NGSL words keep automatic ones.
- Python's bundled CAs fail on api.github.com on this PC; fetch.py uses `truststore` (OS store).
- raw.githubusercontent.com does not resolve here; fetch.py uses the GitHub API instead.
