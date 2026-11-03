# Vazheban (واژه‌بان) — Project Plan, Roadmap & Claude Code Playbook

> A vocabulary-learning web app for Persian speakers, built solo in 3 days with Claude Code on a Pro plan.
> This file is both **your guide** (Parts 0, 4, 5, 8) and **Claude Code's spec** (Parts 2, 3, 6, 7).
> Put it in the repo root as `PLAN.md`. `CLAUDE.md` points Claude Code at the parts it needs.

---

## Table of contents

- [▶ YOUR NEXT STEP](#-your-next-step)
- [Part 0 — Decisions (all confirmed)](#part-0--decisions-all-confirmed-)
- [Part 1 — The plan at a glance](#part-1--the-plan-at-a-glance)
- [Part 2 — Product specification](#part-2--product-specification)
- [Part 3 — Architecture](#part-3--architecture)
- [Part 4 — Claude Code playbook (how to work efficiently on Pro)](#part-4--claude-code-playbook)
- [Part 5 — The 3-day roadmap with session prompts](#part-5--the-3-day-roadmap-with-session-prompts)
- [Part 6 — Promo video spec](#part-6--promo-video-spec)
- [Part 7 — Documentation spec](#part-7--documentation-spec)
- [Part 8 — Deployment on your VPS](#part-8--deployment-on-your-vps)
- [Part 9 — Risks, fallbacks, and what to cut first](#part-9--risks-fallbacks-and-what-to-cut-first)
- [Appendix A — Files to copy into the repo](#appendix-a--files-to-copy-into-the-repo)
- [Appendix B — Sources](#appendix-b--sources)

---

## ▶ YOUR NEXT STEP

**Right now: do Day 0 (tonight, ~1 hour). Nothing else.** Every step is on your Windows 11 PC.

1. **Install the tools.** Open **PowerShell** (normal, not admin) and run these one at a time. Use your VPN if a download is blocked.
   ```powershell
   winget install --id Git.Git -e
   winget install --id OpenJS.NodeJS.LTS -e
   winget install --id Python.Python.3.12 -e
   winget install --id Gyan.FFmpeg -e
   winget install --id Microsoft.VisualStudioCode -e
   powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
   irm https://claude.ai/install.ps1 | iex
   ```
   Close and reopen PowerShell, then check: `git --version`, `node --version`, `python --version`, `uv --version`, `ffmpeg -version`, `claude --version`. If one fails, send me the error.
2. **GitHub:** sign up at github.com (email only) if you don't have an account. Create an empty **private** repo named `vazheban`.
3. **Create the project folder** (PowerShell):
   ```powershell
   mkdir $HOME\vazheban; cd $HOME\vazheban
   git init
   mkdir promo\public, .claude\skills\handoff
   ```
4. **Put files in place:**
   - this file → `vazheban\PLAN.md`
   - your two tracks → `vazheban\promo\public\music-1.mp3` and `music-2.mp3`
   - from **Appendix A**, create `CLAUDE.md`, `PROGRESS.md`, `.claude\settings.json`, `.claude\skills\handoff\SKILL.md` (copy the text inside each code block; open the folder in VS Code with `code .` to make this easy).
5. **Start Claude Code:** in `vazheban\`, run `claude`, log in with your Pro account, then paste the plugin commands from **§4.3**. Type `/exit`. Then open **Git Bash** (installed with Git) in the `vazheban` folder and run the unslop copy commands from §4.3. Run `claude` again.
6. **Paste the S0 prompt** (Part 5) into Claude Code. When it finishes, run `/handoff`.
7. **Stop for tonight.** Tomorrow at **~07:30** (Tehran time), open `claude` and paste the **S1** prompt. Starting early makes your usage windows reset at ~12:30 and ~17:30.

**After every session from now on:** `/handoff` ends with a line **"▶ Your next step:"** that tells you exactly what to do next (test something, give a file, or which prompt to paste after `/clear`). Just follow it.

**You do NOT need to touch the VPS until Day 3 (S11).** Buy it any time before then. Pick **Ubuntu 24.04 LTS**, at least **2 GB RAM, 2 vCPU, 20 GB disk** (building Next.js needs the RAM).

---

## Part 0 — Decisions (all confirmed ✅)

Confirmed on 2026-11-03, with these changes from the first draft:

- **Hosting:** your own Iranian VPS (Ubuntu), no cloud accounts. See D12 and Part 8.
- **Database:** SQLite everywhere (no Postgres server to run).
- **Login:** username + password only. No email, no password reset.
- **Promo video:** rendered once per music track (two tracks), so you can pick the better one.
- **Docs:** short, 3–10 pages of plain Markdown in `docs/`.
- **Budget:** everything free; only GitHub needs an account.

| # | Decision | Recommendation | Why |
|---|---|---|---|
| D1 | **Name** | **واژه‌بان (Vazheban)**, "the word-keeper", like باغبان (gardener). Tagline: *هر واژه، درست پیش از فراموشی* ("every word, right before you forget it"). | Short, Persian, and it describes what spaced repetition does. |
| D2 | **Stack** | Python **FastAPI** backend + **Next.js (TypeScript)** frontend + **SQLite** (WAL mode). Full rationale in Part 3. | Python owns all the logic (scheduling, placement maths, data pipeline); Next.js gives the best mobile + desktop UI quality and animation tooling. |
| D3 | **Spaced repetition algorithm** | **FSRS** (via the `fsrs` Python package) instead of fixed intervals. | Modern, open-source, MIT-licensed, and it gives every card a measurable *stability* and *retrievability*, which is exactly what we need to draw real forgetting curves. |
| D4 | **"Remember it 100%"** | Nobody's recall is ever literally 100%, so define **Mastered (تثبیت‌شده)** = card stability ≥ 60 days **and** the last 3 reviews passed. Inside a session, a failed card keeps coming back until you get it right. | Honest and measurable, and it still gives the "ask again and again until I know it" behaviour you want. |
| D5 | **Movie clips** | PlayPhrase.me has **no public API** and its clips are copyrighted. Use the **YouGlish widget** (free embeddable widget with a JS API, clips from YouTube) inside the card, plus **"Open on PlayPhrase"** and **"Open on Yarn"** deep-link buttons. | The only free option that is actually allowed to embed. The widget loads only when the user taps the tab, to save its free quota. |
| D6 | **Placement exam method** | Two stages: (1) a **Yes/No checklist with fake words** (≈60 real words across frequency bands + 20 pseudowords, about 2 minutes); (2) a short **adaptive multiple-choice** check (English word → choose the Persian meaning, with a "نمی‌دانم" option). | This is the standard research design for vocabulary-size tests. Fake words catch over-claiming, and the MC stage confirms the estimate. Known words are skipped in study. |
| D7 | **Word banks** | (a) **504 Essential Words**, word list + lesson grouping only (no book sentences, which are copyrighted); (b) **NGSL 2,809 core words** split into 7 levels (CC BY-SA licence); (c) a "My words" bank the user adds to. | 504 as you required. NGSL is the best open list of the most useful English words, so it gives real levels. |
| D8 | **Persian meanings source** | Automatic first pass from the open **VahidN/EnglishToPersianDictionaries** (Apache-2.0), English definitions/IPA/audio from **dictionaryapi.dev** (audio files are downloaded at build time and served from our own server, so they work inside Iran). Then a Claude-written **curated layer for the 504 words** (original example sentences + Persian translations), which you spot-check as a native speaker. | Fully free. AI-generated content is limited to 504 words, so it stays reviewable. |
| D9 | **Extra features (my additions)** | P1: **Memory Field** (all words as dots on their forgetting curves, with a time slider to see the future); per-card **sawtooth memory history**; **Jalali calendar** streak heatmap with Persian digits; **guest mode** (take the exam before signing up); dark mode. P2: Persian→English typing mode; installable PWA. | Visualises the science, feels native to Iranians, lowers sign-up friction. |
| D10 | **Promo video tool** | **Remotion** (videos written as React code). Real UI footage recorded by a Playwright script, and **cuts synced to the music beats** detected with a Python script (`librosa`). | Most professional result that Claude Code can build by itself, and the beat-sync step adds a nice Python piece. |
| D11 | **Docs** | English, **3–10 pages** of plain Markdown in `docs/` with Mermaid diagrams (GitHub renders both). No docs site to build. | Short, cheap in tokens, still covers architecture, code, and the low-level chapter. |
| D12 | **Hosting** | Your **Iranian VPS (Ubuntu 24.04 LTS)**: nginx in front, FastAPI and Next.js as systemd services, SQLite file, plain HTTP on the server IP (or HTTPS later if you get a domain). | Free beyond the VPS, fast for users in Iran, no foreign account or card needed. |

**Accounts you need:** only **GitHub** (free, email only, no card). Your Claude Pro subscription you already have. Everything else (Remotion, fonts, datasets, YouGlish widget, dictionaryapi.dev) needs no account.

**Music files:** save them as `promo/public/music-1.mp3` and `promo/public/music-2.mp3`. Use in a class presentation only.

---

## Part 1 — The plan at a glance

**What we're building:** a Persian-first (RTL) web app where a learner:

1. takes a 3–5 minute placement exam → gets an estimated vocabulary size and level, and the words they already know are marked;
2. picks a word bank (504 / NGSL levels) and a daily goal;
3. studies **word cards** (meaning in Persian, IPA + audio, example sentences, real-video usage) scheduled by FSRS;
4. watches their memory on a live **forgetting-curve visualisation**, and sees streaks and progress.

**Deliverables:**

| Deliverable | Where |
|---|---|
| Working website (phone + PC) | `http://<your-VPS-IP>` |
| Source code (monorepo) | GitHub |
| Promo video, one per music track (16:9) | `promo/out/` |
| Documentation (3–10 pages) | `docs/` (rendered by GitHub) |
| This plan + progress log | `PLAN.md`, `PROGRESS.md` |

**Timeline:** Day 0 (tonight) setup → Day 1 backend + data + exam → Day 2 study experience + visualisations + polish → Day 3 deploy to VPS + video + docs. Every day ends with a working, committed demo.

**Honest constraint:** 3 days on a **Pro** plan means Claude Code usage limits will bind before your typing speed does. The playbook in Part 4 is built around that: short sessions, one phase per session, `/clear` between phases, and a cut list (Part 9) for when you run out.

---

## Part 2 — Product specification

> Claude Code: this section is the source of truth for features. P0 = must ship, P1 = should ship, P2 = only if time remains.

### 2.1 Users and context

- Persian speakers (high-school to adult), on phones more than PCs, often on slow or unstable connections.
- UI language: **Persian (RTL)**. Learning content: **English (LTR)** embedded inside RTL layout.

### 2.2 Feature list

| ID | Feature | Priority |
|---|---|---|
| F1 | Username + password sign-up / login / logout (no email, no password reset); progress stored per user | P0 |
| F2 | Guest mode: take the placement exam before signing up, result saved on sign-up | P1 |
| F3 | Placement exam (Yes/No + adaptive MC) → vocabulary-size estimate, level, known-words list | P0 |
| F4 | Word banks: 504 (42 lessons × 12), NGSL levels 1–7, "My words" | P0 (504, NGSL), P1 (My words) |
| F5 | Word card (front/back, full content in 2.4) | P0 |
| F6 | Study session: due reviews + new cards up to the daily goal, FSRS-scheduled, failed cards repeat in-session | P0 |
| F7 | "In movies & real speech" tab: YouGlish widget (lazy-loaded) + PlayPhrase/Yarn deep links | P0 |
| F8 | Pronunciation audio (dictionaryapi.dev audio files **downloaded at build time and served by our server**, fallback to browser `speechSynthesis`) | P0 |
| F9 | **Memory Field**: every studied word as a dot on its forgetting curve; time slider; Ebbinghaus reference curve | P0 |
| F10 | Per-card memory history (sawtooth curve of retrievability across reviews) | P1 |
| F11 | Dashboard: words learned / mastered, due today, Jalali-calendar streak heatmap, vocabulary-size trend | P0 (basic), P1 (heatmap) |
| F12 | Onboarding: choose bank + daily goal (5/10/20 new words) | P0 |
| F13 | Settings: daily goal, theme (light/dark/system), audio autoplay | P1 |
| F14 | Persian→English typing mode for mastered words | P2 |
| F15 | Installable PWA (manifest + icons; offline shell) | P2 |
| F16 | Landing page (Persian) explaining the method, with the forgetting curve as hero visual | P1 |

### 2.3 Placement exam (F3) — algorithm

**Frequency bands.** Rank words with the `wordfreq` Python package. Bands: 1k, 2k, 3k, 4k, 5k, 6–8k, 9–10k (7 bands).

**Stage 1 — Yes/No (≈2 min).**
- 8–9 real words per band (≈60 total) + 20 pseudowords (generated English-looking non-words, validated as having `wordfreq` frequency 0 and not appearing in any dictionary source).
- Mixed order. The user taps "می‌شناسم" (I know it) or "نمی‌شناسم" (I don't).
- Per band: hit rate `h_b`. Global false-alarm rate `f` (yes answers on pseudowords).
- Corrected knowledge per band: `p_b = max(0, (h_b − f) / (1 − f))`.
- If `f > 0.25` show a gentle note ("you said yes to some made-up words") and make Stage 2 longer.

**Stage 2 — adaptive MC (≈1–2 min, 12–15 items).**
- Start at the band where `p_b` first drops below 0.5.
- Item: English word → 4 Persian meanings + "نمی‌دانم". Distractors: meanings of other words of the same part of speech and band.
- Correct → move up a band; wrong/"don't know" → move down. Update `p_b` for each band as a weighted average of Stage 1 and Stage 2 evidence.

**Result.**
- Vocabulary size `V = Σ p_b × band_size_b`, shown rounded to the nearest 100 with a ± range.
- Level label from `V` (rough mapping, documented as approximate): <1000 مبتدی، 1000–2499 پایه، 2500–3999 متوسط، 4000–5999 فرامتوسط، ≥6000 پیشرفته.
- Words the user marked "yes" **and** didn't contradict in Stage 2 are inserted as `known_from_placement` cards with a long initial stability, so they appear rarely, as light checks.
- Unit-test the estimator: perfect answers → upper bound; all "no" → near 0; all "yes" including pseudowords → flagged unreliable.

### 2.4 Word card (F5)

**Front:** headword (large, LTR), IPA, part of speech, 🔊 audio button. Optional "hint": first Persian meaning blurred.

**Back:**
- Persian meanings (1–3), in the order of the most common sense.
- Simple English definition.
- Example sentence (EN) + Persian translation. For 504 words these come from the curated layer and are **original**, never copied from the book.
- Collocations / word family (e.g. *abandon → abandonment, abandoned*).
- Tabs: **"در فیلم‌ها و گفتار واقعی"** (YouGlish widget, loaded only when opened, with "Powered by YouGlish" visible + PlayPhrase/Yarn buttons) · **"حافظه‌ی من"** (sawtooth history, F10) · **"یادداشت"** (user note, P2).

**Rating buttons** (Persian labels, next interval shown under each, like Anki): دوباره (Again) · سخت (Hard) · خوب (Good) · آسان (Easy). Keyboard: 1–4 and Space to flip. Mobile: big tap targets in the thumb zone at the bottom.

### 2.5 Spaced repetition (F6) — rules

- Library: `fsrs` (py-fsrs). Desired retention 0.90. Store the scheduler state per (user, word) plus a review log.
- Session queue = all due cards (oldest first) + new cards up to the daily goal; reviews come before new cards. Cap a session at ~50 cards.
- **Again** → card is re-inserted 3–5 positions later in the same session until it's rated Good/Easy once (learning steps).
- **Mastered** (D4): stability ≥ 60 days AND last 3 reviews ≥ Good. Mastered cards still get reviewed, just rarely.
- Retrievability for visualisation comes from the library's own function (do not re-implement the formula; document the formula of the installed version in the docs).

### 2.6 Memory Field (F9) — the signature visual

- X axis: days since last review (log-ish scale). Y axis: current recall probability (0–100%).
- Each studied word is a dot on its own decay curve, coloured by state (learning / review / mastered / due). Tap a dot → open the card.
- A shaded "due zone" below 90%.
- **Time slider** "۷ روز بعد / ۳۰ روز بعد": drag forward and all dots slide down their curves (animation), which shows *why* reviewing matters.
- Toggle the **Ebbinghaus 1885 reference curve** (savings: 20 min 58%, 1 h 44%, 9 h 36%, 1 d 34%, 2 d 28%, 6 d 25%, 31 d 21%) to compare "no review" against "with FSRS".
- Mobile: same chart at full width plus a sorted list below ("weakest words first").
- Respect `prefers-reduced-motion`.

### 2.7 Persian / RTL requirements (all screens)

- `<html lang="fa" dir="rtl">`. Use CSS **logical properties** (`margin-inline-start`, `padding-inline`, `inset-inline-end`), never left/right.
- English words inside Persian text: wrap in `<bdi>` or `<span dir="ltr" lang="en">` so the Unicode bidi algorithm can't scramble punctuation.
- Fonts: **Vazirmatn** (variable, OFL) for Persian. A distinct Latin face for English headwords chosen by the design pass. Persian line-height 1.8–2.0, **no letter-spacing and no italics on Persian** (they break letter joining).
- Numbers: Persian digits via `Intl.NumberFormat('fa-IR')`; dates via `Intl.DateTimeFormat('fa-IR-u-ca-persian')` (Jalali calendar).
- Copy uses the **ZWNJ (نیم‌فاصله)** correctly (می‌شناسم, واژه‌ها) and Persian ی/ک, never Arabic ي/ك.
- Normalise user input: Arabic ي→ی, ك→ک, Persian/Arabic digits → ASCII where numbers are parsed.
- Mirror directional icons (arrows, "next") in RTL. Do **not** mirror media controls or charts' time axes unless intended.

### 2.8 UX and frontend quality targets (evidence-based)

| Principle | Concrete rule |
|---|---|
| Fitts's law | Tap targets ≥ 44×44 px; rating buttons in the bottom thumb zone on mobile |
| Hick's law | Max 4 choices per decision; one primary action per screen |
| Cognitive load | One card at a time, progressive disclosure (tabs on the card back) |
| Doherty threshold | Every interaction responds visually in < 400 ms (optimistic UI on rating) |
| Readability | Line length 45–75 characters; body ≥ 16 px; WCAG 2.2 AA contrast |
| Core Web Vitals (mobile) | LCP < 2.5 s, INP < 200 ms, CLS < 0.1; Lighthouse ≥ 90 for Performance and Accessibility |
| Accessibility | Full keyboard support, visible focus, `aria-live` for card flips/results, reduced-motion support |
| Feedback | Immediate, calm feedback; no confetti spam; motion is used to explain (curves, card flip), not to decorate |

**Design direction (to be finalised by the frontend-design skill in Session 4):** "calm manuscript meets instrument panel". Warm paper background, deep ink text, one turquoise accent (فیروزه‌ای, Isfahan tile) and one saffron highlight for due/attention; thin precise lines for charts. The same palette is used in the promo video.

---

## Part 3 — Architecture

### 3.1 Stack decision (with reasons)

| Layer | Choice | Why this over alternatives |
|---|---|---|
| API | **Python 3.12 + FastAPI + Pydantic v2** | Python-first as you asked; async; auto-generated OpenAPI schema → typed frontend client; excellent docs story |
| ORM / migrations | **SQLAlchemy 2 + Alembic** | Standard, explicit, easy to explain in docs |
| Scheduling | **fsrs** (py-fsrs) | State-of-the-art open SRS algorithm, MIT |
| Data pipeline | Python scripts: `wordfreq`, dictionary parsers, `pydantic` validation | Reproducible data build, all in Python |
| DB | **SQLite** (WAL mode) in dev and production | One file, nothing to install or administer; plenty for a class-size app. SQLAlchemy keeps Postgres as a later option |
| Auth | Username + password, **argon2** hashing, session JWT in **httpOnly, SameSite=Lax cookie** (`Secure` only when served over HTTPS) | Simple, no email service, no third-party login |
| Frontend | **Next.js (App Router) + TypeScript + Tailwind CSS** | Best ecosystem for responsive, accessible, animated UI; SSR for fast first load on phones |
| UI primitives | Radix-based components (shadcn/ui) | Accessible by default; we restyle them |
| Motion | Motion (framer-motion) | Card flips, curve animations, reduced-motion aware |
| Charts | D3 (scales/shapes) rendered as SVG in React | Full control for the custom Memory Field |
| Data fetching | TanStack Query + client generated from OpenAPI (`openapi-typescript`) | Typed end-to-end, caching, optimistic updates |
| Tests | pytest (backend), one Playwright end-to-end smoke test | Covers the logic that matters with minimal tokens |
| Docs | Plain Markdown + Mermaid in `docs/` | GitHub renders both; zero build step |
| Video | Remotion + Playwright capture + librosa beat detection | Code-generated, reproducible promo |
| Tooling | `uv` (Python), `npm` (Node), ruff, eslint | Fast, standard |

**Why not Django + HTMX?** It would keep more code in Python, but the core experiences here (card flips, a draggable time slider on an animated chart, optimistic rating) are client-side interaction. A typed API + React frontend is cleaner for that, and the API boundary makes the architecture easy to document.

### 3.2 System diagram

```mermaid
flowchart LR
  subgraph Client["Browser (phone / PC)"]
    UI["Next.js app (React, RTL UI)"]
    YG["YouGlish widget (iframe, lazy, needs VPN in Iran)"]
  end
  subgraph VPS["Iranian VPS — Ubuntu 24.04"]
    NG["nginx :80 (reverse proxy + static audio)"]
    NX["Next.js server :3000 (systemd)"]
    API["FastAPI / uvicorn :8000 (systemd)"]
    SRS["FSRS scheduler"]
    PLC["Placement estimator"]
    DB[("SQLite file")]
    AU["/audio/*.mp3 files"]
  end
  UI -->|HTTP| NG
  NG -->|"/"| NX
  NG -->|"/api/*"| API
  NG --> AU
  API --> SRS
  API --> PLC
  API --> DB
  UI -.-> YG
```

**Same-origin trick:** the browser only ever talks to one address. In production nginx sends `/api/*` to FastAPI and everything else to Next.js; in development Next.js rewrites `/api/:path*` to `localhost:8000`. So the auth cookie is first-party and there is no CORS setup.

### 3.3 Repository layout

```
vazheban/
├── CLAUDE.md                 # short rules for Claude Code (Appendix A)
├── PLAN.md                   # this file
├── PROGRESS.md               # session log + next steps (handoff target)
├── .claude/
│   ├── settings.json         # permission allowlist
│   └── skills/handoff/SKILL.md
├── data/
│   ├── sources/              # downloaded raw inputs (gitignored if large)
│   ├── curated/              # Claude-written 504 enrichment, reviewed by you
│   ├── scripts/              # build_words.py, make_pseudowords.py, validate.py
│   ├── build/words.json      # final dataset → seeded into DB
│   └── build/audio/          # downloaded pronunciation mp3s (served by nginx)
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app factory
│   │   ├── config.py
│   │   ├── db.py
│   │   ├── models/           # SQLAlchemy models
│   │   ├── schemas/          # Pydantic models
│   │   ├── routers/          # auth, banks, words, placement, study, stats
│   │   └── services/         # srs.py, placement.py, auth.py
│   ├── alembic/
│   ├── tests/
│   └── pyproject.toml
├── frontend/
│   ├── app/                  # routes (fa, RTL)
│   ├── components/           # Card, MemoryField, RatingBar, ...
│   ├── lib/                  # api client, fa-format helpers, normalise.ts
│   └── e2e/                  # Playwright smoke test
├── promo/                    # Remotion project + capture scripts
├── deploy/                   # nginx site, systemd units, deploy.sh
└── docs/                     # 3–10 pages of Markdown
```

### 3.4 Data model

```mermaid
erDiagram
  USER ||--o{ USER_CARD : studies
  USER ||--o{ REVIEW_LOG : produces
  USER ||--o{ PLACEMENT_SESSION : takes
  WORD ||--o{ USER_CARD : "is scheduled as"
  WORD ||--o{ BANK_WORD : "belongs to"
  WORD_BANK ||--o{ BANK_WORD : contains
  USER_CARD ||--o{ REVIEW_LOG : has
  PLACEMENT_SESSION ||--o{ PLACEMENT_ITEM : contains

  USER {
    int id
    string username
    string password_hash
    int daily_goal
    string theme
    datetime created_at
  }
  WORD {
    int id
    string lemma
    string pos
    string ipa
    string audio_url
    json fa_meanings
    string en_definition
    string example_en
    string example_fa
    json family
    int freq_rank
  }
  WORD_BANK {
    int id
    string slug
    string title_fa
    string licence
  }
  BANK_WORD {
    int bank_id
    int word_id
    int lesson
    int position
  }
  USER_CARD {
    int id
    int user_id
    int word_id
    json fsrs_card
    datetime due
    float stability
    float difficulty
    string state
    int reps
    int lapses
    bool known_from_placement
    datetime mastered_at
  }
  REVIEW_LOG {
    int id
    int user_card_id
    int rating
    datetime reviewed_at
    int elapsed_ms
  }
  PLACEMENT_SESSION {
    int id
    int user_id
    string guest_token
    int estimate
    int estimate_low
    int estimate_high
    float false_alarm_rate
    datetime finished_at
  }
  PLACEMENT_ITEM {
    int id
    int session_id
    int word_id
    bool is_pseudo
    string stage
    string answer
    bool correct
  }
```

Index `USER_CARD(user_id, due)`; unique `(user_id, word_id)`.

### 3.5 API (v1)

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register`, `/auth/login`, `/auth/logout` | Session cookie |
| GET | `/me` | Current user + settings |
| PATCH | `/me` | Daily goal, theme |
| GET | `/banks`, `/banks/{slug}/words?lesson=` | Word banks |
| GET | `/words/{id}` | Full card content |
| POST | `/placement/start` | Creates a session (guest or user), returns Stage 1 items |
| POST | `/placement/{id}/answers` | Batch answers for a stage, returns Stage 2 items or result |
| POST | `/placement/{id}/claim` | Attach a guest result to a newly registered user |
| GET | `/study/queue` | Due + new cards for today |
| POST | `/study/review` | `{card_id, rating, elapsed_ms}` → updated schedule + next intervals |
| GET | `/stats/overview` | Counts, streak, size estimate history |
| GET | `/stats/memory-field?at=` | Points for the Memory Field at "now + offset" |
| GET | `/cards/{id}/history` | Retrievability series for the sawtooth chart |

Rate-limit `/auth/login` (e.g. 5/min/IP). Validate all input with Pydantic. Never return password hashes.

---

## Part 4 — Claude Code playbook

### 4.1 What Claude Code is, in one paragraph

Claude Code is an agent in your terminal. It reads and edits files in your project, runs commands (tests, installs, git), and works in a loop until a task is done. Your Pro plan shares one usage pool between claude.ai chat and Claude Code, with a **rolling 5-hour window** that starts at your first message plus a **weekly cap**. Run `/usage` inside Claude Code at any time to see where you stand. The whole playbook below is about spending that budget on code, not on re-explaining context.

### 4.2 Install (Day 0)

**Windows** (install Git for Windows first, since Claude Code uses Git Bash):

```powershell
irm https://claude.ai/install.ps1 | iex
```

**macOS / Linux / WSL:**

```bash
curl -fsSL https://claude.ai/install.sh | bash
```

Then, in your project folder: `claude` → log in with your Pro account. If either command fails, follow the official setup page (Appendix B). Also install: **Node.js LTS**, **Python 3.12**, **uv** (`pip install uv` or the official installer), **ffmpeg** (for video), and VS Code.

### 4.3 Skills and plugins — what to install and why

I checked the three you suggested. Note that I couldn't benchmark them myself; star counts and the numbers below come from each project's own page.

| Tool | What it actually is | Verdict for this project |
|---|---|---|
| **ponytail** (DietrichGebert) | An always-on skill that makes Claude write the minimum code needed: reuse what exists, standard library first, but never cut validation, security or accessibility. Adds `/ponytail-review` and `/ponytail-audit`. Its authors report about 45% fewer tokens and 53% less code in their own benchmark. ~176k stars. | ✅ **Install.** On a Pro plan, fewer tokens per task is the most valuable thing a skill can give you, and the review command is a cheap end-of-day quality gate. Use `/ponytail off` during promo/docs sessions if it feels too terse. |
| **frontend-design** (Anthropic, official) | Gives Claude a design process (typography, colour, motion, composition) before it writes UI, and steers away from generic "AI-looking" defaults. | ✅ **Install.** This is the single biggest lever on how the site looks. |
| **unslop** (heydamir) | A skill that audits an existing UI for "AI slop" (purple gradients, glows, emoji labels, uneven spacing), proposes a direction, then fixes it pass by pass. ~6.5k stars. | ✅ **Install per-project, run on demand.** Use it once on Day 2 on the 3 key screens. Not always-on, so it costs nothing until used. |
| **anti-slop** (miqdadbadjuber) | A 38-rule filter for UI, copy and code, with 6 sub-skills and a mandatory pass/fail report each session. ~7k stars. | ⏭️ **Skip.** It overlaps with frontend-design + unslop, and its always-loaded rules and per-session report spend context you need on a Pro plan. Its copywriting rules target English copy; ours is Persian. |
| **Remotion Agent Skills** (official, Remotion team) | Teaches Claude Remotion's timing, audio, captions and rendering conventions. | ✅ **Install inside `promo/` only**, on Day 3. |

**Commands (inside Claude Code):**

```text
/plugin marketplace add DietrichGebert/ponytail
/plugin install ponytail@ponytail

/plugin marketplace add anthropics/claude-code
/plugin install frontend-design@claude-code-plugins
```

```bash
# unslop, project-level (run in the repo root, Git Bash / terminal)
git clone https://github.com/heydamir/unslop /tmp/unslop
mkdir -p .claude/skills && cp -r /tmp/unslop/skills/unslop .claude/skills/

# Remotion skills — Day 3, inside promo/
npx skills add remotion-dev/skills
```

Restart Claude Code after installing plugins. Check with `/plugin` and by asking "which skills do you have?". If a marketplace name has changed, search inside `/plugin`.

**Optional:** a browser-automation MCP (e.g. Playwright MCP) lets Claude screenshot its own UI. It's powerful but screenshots are expensive in tokens, so only use it at phase checkpoints, not on every change.

### 4.4 The session ritual (do this every time)

```
1. Start:   claude            (in repo root; CLAUDE.md loads automatically)
2. Prompt:  paste the session prompt from Part 5
3. Plan:    Shift+Tab until "plan mode" → Claude proposes a plan → you read it, correct it, approve
4. Build:   let it implement; it runs tests itself (allowlisted commands = no permission spam)
5. Verify:  you click through the feature in the browser for 2 minutes
6. Handoff: /handoff     → updates PROGRESS.md + docs notes + git commit
7. Reset:   /clear       → next session starts clean
```

**Rules that save the most budget:**

- **One phase per session, then `/clear`.** Long "kitchen-sink" sessions get slower, dumber, and more expensive, because every message re-sends the whole conversation.
- **The handoff file is the memory**, not the chat. `PROGRESS.md` + `PLAN.md` let a fresh session continue in one prompt.
- **After two failed fix attempts, stop.** `/clear` and write a better prompt with what you learned. Don't argue with a confused context.
- **Run dev servers yourself** in a separate terminal (`uv run uvicorn …`, `npm run dev`). Paste only the relevant error lines, not entire logs.
- **Use plan mode for anything touching more than 2 files.** Fixing a plan is cheap; fixing code is expensive.
- **`Esc`** stops Claude mid-action; **`/rewind`** rolls back to a checkpoint. Commit after every phase anyway.
- **Model:** use the default (Sonnet) for implementation. If `/model` offers a cheaper model (e.g. Haiku), use it for bulk data generation (Session 10).
- **Time your windows:** the 5-hour window starts at your first message. Send the first message of the day early (e.g. 07:30), even a tiny planning prompt, so the window resets at a useful time (12:30, then 17:30, then 22:30). That gives about 3 full windows per day.
- **If you hit the limit:** take the break (review the UI, test on your phone, check curated Persian data), or enable extra usage in claude.ai Settings → Usage if you're willing to pay.

**Subagents on Pro:** each subagent starts with a fresh context, so it costs tokens to re-read the project. Use them only for (a) the end-of-day `/ponytail-review`, and (b) the docs session, where a read-only explorer summarising the codebase keeps the main context clean. Don't run parallel worktrees on Pro.

### 4.5 One-time project setup (Day 0)

1. `mkdir vazheban && cd vazheban && git init`
2. Copy `PLAN.md` (this file), and from Appendix A: `CLAUDE.md`, `PROGRESS.md`, `.claude/settings.json`, `.claude/skills/handoff/SKILL.md`.
3. Create a GitHub repo and push.
4. Install the skills from 4.3.
5. Run **Session 0** (Part 5).

---

## Part 5 — The 3-day roadmap with session prompts

**How to read this:** each session ≈ one focused Claude Code conversation (≈ 30–90 min). Windows (W1…W9) are your 5-hour usage windows. Every prompt is self-contained because you `/clear` between sessions. Paste them as-is, adding any notes.

| Day | Window | Sessions | End-of-window demo |
|---|---|---|---|
| Day 0 (tonight) | — | S0 setup | Repo, skills, CLAUDE.md working |
| Day 1 | W1 | S1 data pipeline, S2 backend core | `words.json` built; API with auth + banks, tests green |
| Day 1 | W2 | S3 SRS + placement engines, S4 frontend foundation | Typed client, RTL shell, login works in browser |
| Day 1 | W3 | S5 placement exam UI | **Demo: sign up → take exam → see result** |
| Day 2 | W4 | S6 study session + card | Study cards with audio + YouGlish |
| Day 2 | W5 | S7 Memory Field, S8 dashboard/onboarding/landing | **Demo: full learning loop + visualisation** |
| Day 2 | W6 | S9 unslop + responsive/a11y + e2e, S10 curated 504 data | Polished UI, Lighthouse ≥ 90 |
| Day 3 | W7 | S11 deploy to VPS | **Live on `http://<VPS-IP>`** |
| Day 3 | W8 | S12–S13 promo video | MP4 rendered |
| Day 3 | W9 | S14 docs + final review | Docs done, presentation ready |

---

### S0 — Setup check (Day 0)

```text
Read CLAUDE.md and PLAN.md (Parts 0–3 only). Don't write app code yet.

1. Confirm you can see the skills: ponytail, frontend-design, unslop, handoff. List them.
2. Create the folder skeleton from PLAN.md §3.3 with empty placeholder files where needed
   (no code yet), plus .gitignore files for Python, Node, and data/sources/.
3. Check the tools exist and print versions: python, uv, node, npm, git, ffmpeg.
   If something is missing, tell me the exact install command for my OS instead of working around it.
4. In PROGRESS.md, write the decisions from PLAN.md Part 0 (all confirmed).
5. Check that promo/public/music-1.mp3 and music-2.mp3 exist.
I'm on Windows 11; use commands that work in PowerShell/Git Bash.
```

---

### S1 — Data pipeline (Day 1, W1)

```text
Phase: S1 Data pipeline. Read CLAUDE.md, PROGRESS.md, then PLAN.md §2.3, §2.4, D7, D8.
Use plan mode first.

Goal: a reproducible Python pipeline in data/ that produces data/build/words.json.

Inputs to obtain (scripts must download or read them; record each source + licence in data/SOURCES.md):
- NGSL 1.2 word list (newgeneralservicelist.com, CC BY-SA 4.0). If the download URL can't be fetched
  automatically, stop and ask me to download the file into data/sources/.
- The 504 Essential Words word list WITH lesson numbers (42 lessons × 12). Find a public
  machine-readable copy (e.g. a GitHub repo of a 504 app). Use ONLY words + lesson numbers,
  never the book's sentences or stories. Validate: exactly 504 unique words, 42 lessons of 12.
- Persian meanings: clone VahidN/EnglishToPersianDictionaries (Apache-2.0). Inspect the
  "essential-english-words", "learn-english" and the generic dictionaries; write a lookup that
  picks up to 3 meanings per lemma (prefer the essential/learn lists, then generic), dedupes, and
  normalises Persian text (Arabic ي/ك → ی/ک, fix ZWNJ, trim).
- Frequency rank via the `wordfreq` package.

Output schema (pydantic model in data/scripts/schema.py, used to validate):
lemma, pos, freq_rank, banks[{slug, lesson?, position}], fa_meanings[1..3], en_definition?, ipa?,
audio_url?, example_en?, example_fa?, family[]
- IPA/audio/definition: fetch from api.dictionaryapi.dev with caching to data/sources/dictapi_cache/,
  polite rate (≤ 5 req/s), and skip on 404. DOWNLOAD each audio mp3 into data/build/audio/<lemma>.mp3
  and store audio_url as "/audio/<lemma>.mp3" (our server will serve them; foreign URLs may be
  blocked in Iran). If a request fails because of my network, tell me to turn on my VPN.
- Also generate data/build/pseudowords.json: 60 English-looking non-words with wordfreq frequency 0
  and absent from every dictionary source.

Done when:
- `uv run python data/scripts/build_words.py` rebuilds everything from cache.
- `uv run python data/scripts/validate.py` passes and prints a coverage report:
  % of words with ≥1 Persian meaning, with IPA, with audio. List missing words in data/build/missing.txt.
- Keep scripts small. No database work in this session.
End with /handoff.
```

---

### S2 — Backend core (Day 1, W1)

```text
Phase: S2 Backend core. Read CLAUDE.md, PROGRESS.md, PLAN.md §3.1, §3.4, §3.5. Plan mode first.

Build backend/ with uv: FastAPI app factory, settings via env (DATABASE_URL defaults to SQLite file),
SQLAlchemy 2 models for ALL tables in §3.4, Alembic initial migration, and:
- seed command: `uv run python -m app.seed` loads data/build/words.json into words, word_banks, bank_words
  (idempotent).
- Auth: register/login/logout/me as in §3.5 with USERNAME + password (no email). Argon2 hashing,
  session JWT in an httpOnly, SameSite=Lax cookie; Secure flag from env COOKIE_SECURE (false for
  plain-HTTP deploy). Login rate limit 5/min/IP. SQLite in WAL mode.
- Banks + words read endpoints.
- pytest: auth happy path + wrong password + duplicate username; seed idempotency; bank listing.
- /docs (OpenAPI) must work; export openapi.json to backend/openapi.json via a small script.

Do not implement study/placement yet (next session). Run tests until green. End with /handoff.
```

---

### S3 — SRS + placement engines (Day 1, W2)

```text
Phase: S3 Engines. Read CLAUDE.md, PROGRESS.md, PLAN.md §2.3, §2.5, §2.6, §3.5. Plan mode first.

1. services/srs.py wrapping the `fsrs` package (check the installed version's API before writing code):
   - review(card, rating, now) → updated card + review log
   - next_intervals(card, now) for all 4 ratings (shown under buttons)
   - retrievability(card, at) using the LIBRARY's function
   - is_mastered(card, last_reviews) per D4
   - queue building per §2.5 (due first, then new up to daily goal, cap 50)
2. services/placement.py: band sampling, Stage 1 scoring with false-alarm correction, Stage 2 adaptive
   item selection, final estimate + range + level label, known-word extraction. Pure functions.
3. Routers: /placement/*, /study/queue, /study/review, /stats/overview, /stats/memory-field,
   /cards/{id}/history (history = retrievability series sampled between reviews).
4. Tests: estimator edge cases from §2.3; SRS: Again re-queues in session, mastered rule,
   memory-field points move down when `at` increases. Regenerate openapi.json.
End with /handoff.
```

---

### S4 — Frontend foundation (Day 1, W2)

```text
Phase: S4 Frontend foundation. Read CLAUDE.md, PROGRESS.md, PLAN.md §2.7, §2.8, §3.1–3.3.
Use the frontend-design skill. Plan mode first: propose the visual direction (palette tokens, type
scale, Latin + Persian font pairing, spacing, radius, motion durations) based on §2.8's direction
and show it to me before building.

Then build frontend/ (Next.js App Router, TypeScript, Tailwind):
- Root layout lang="fa" dir="rtl", Vazirmatn via next/font, light/dark themes from CSS variables.
- next.config rewrites /api/:path* → API_URL (env, default http://localhost:8000) for development;
  in production nginx does the same routing. Serve /audio/* from data/build/audio in dev.
- Typed API client from backend/openapi.json (openapi-typescript) + TanStack Query provider.
- lib/fa.ts: toFaDigits, formatJalali, normalisePersianInput (ي→ی, ك→ک, digits).
- App shell: responsive nav (bottom tab bar on mobile, side rail on desktop), username login + signup
  pages wired to the API, protected-route handling.
- Fonts must be self-hosted at build time (next/font does this), no runtime calls to Google.
- A /styleguide page showing tokens, buttons, inputs, and a sample word card skeleton in both themes.
Done when I can sign up and log in in the browser on desktop and on a 390px-wide viewport.
End with /handoff.
```

---

### S5 — Placement exam UI (Day 1, W3)

```text
Phase: S5 Placement exam UI. Read CLAUDE.md, PROGRESS.md, PLAN.md §2.3, F2, F3.

Build /placement:
- Intro screen (what the test is, ~4 minutes, "be honest — some words are made up").
- Stage 1: one word at a time, big "می‌شناسم / نمی‌شناسم" buttons (keyboard: → / ←, mirrored correctly
  for RTL), progress bar, answers batched to the API.
- Stage 2: MC items with 4 Persian options + "نمی‌دانم".
- Result screen: animated vocabulary-size number (Persian digits), ± range, level label, a band bar
  chart, a note if false alarms were high, and a CTA to sign up (guest) or start studying (user).
  Guest flow: store guest token, claim after signup (F2).
Test the whole flow in the browser myself after you finish; tell me exactly what to click.
End with /handoff — this is the Day 1 demo checkpoint.
```

---

### S6 — Study session and word card (Day 2, W4)

```text
Phase: S6 Study. Read CLAUDE.md, PROGRESS.md, PLAN.md §2.4, §2.5, F5–F8, F12.

- Onboarding (first login without cards): choose bank (504 / NGSL level / auto from placement)
  and daily goal 5/10/20.
- /study: card component with flip (Motion, reduced-motion aware), front/back per §2.4, audio button
  (audio_url, fallback speechSynthesis en-US), rating bar with next intervals, keyboard 1–4/Space,
  optimistic update, in-session re-queue of Again cards, end-of-session summary.
- "در فیلم‌ها" tab: YouGlish widget loaded via its JS API ONLY when the tab is opened, English accent,
  attribution visible; PlayPhrase and Yarn deep-link buttons (verify the URL formats work). If the
  widget script fails to load (YouTube is filtered in Iran without VPN), show a calm Persian note
  and keep the deep-link buttons.
- English inside Persian text uses <bdi>.
Done when a full session works on mobile width and desktop. End with /handoff.
```

---

### S7 — Memory Field (Day 2, W5)

```text
Phase: S7 Memory Field. Read CLAUDE.md, PROGRESS.md, PLAN.md §2.6, F9, F10.

Build /memory with a custom D3-scales + React SVG chart:
- dots per studied word on their decay curves (data from /stats/memory-field), colour by state,
  due zone shading below 90%, tap/click → card drawer.
- time slider (0 → 30 days ahead) that refetches or interpolates and animates dots down their curves.
- toggle for the Ebbinghaus reference curve (values in §2.6), with a one-line Persian explanation.
- below the chart on mobile: "weakest first" list.
- Card back "حافظه‌ی من" tab: sawtooth history chart from /cards/{id}/history.
Seed a demo user with ~60 cards and realistic review history (script backend/app/demo_seed.py)
so the chart looks alive. Performance: smooth at 500 dots. End with /handoff.
```

---

### S8 — Dashboard, settings, landing (Day 2, W5)

```text
Phase: S8. Read CLAUDE.md, PROGRESS.md, PLAN.md F11, F13, F16.

- /dashboard: due today (primary CTA), learned/mastered counts, vocabulary-size trend,
  Jalali-calendar streak heatmap (Persian month names, Persian digits), bank progress bars.
- /settings: daily goal, theme, audio autoplay.
- Landing page "/" for logged-out users: hero with an animated forgetting curve that gets "rescued"
  by review points, 3 short sections (exam → cards → memory), CTA to the placement exam.
  Persian copy: short, calm, concrete; no hype words, no emoji. Show me the copy before finalising.
End with /handoff — Day 2 demo checkpoint.
```

---

### S9 — Polish pass (Day 2, W6)

```text
Phase: S9 Polish. Read CLAUDE.md, PROGRESS.md, PLAN.md §2.7, §2.8.

1. Run /unslop on: landing, study card, memory field. Show the audit + proposed direction first;
   keep our palette and RTL rules.
2. Responsive + a11y audit at 360, 390, 768, 1280 px: tap targets, focus states, contrast, aria-live,
   bidi correctness of mixed EN/FA strings, mirrored icons.
3. Add PWA manifest + icons (F15) only if cheap.
4. One Playwright smoke test: signup → placement (stub answers) → study one card → memory page loads.
5. Fix anything that breaks Lighthouse mobile ≥ 90 (Performance, Accessibility).
End with /handoff.
```

---

### S10 — Curated 504 layer (Day 2, W6 — budget permitting)

```text
Phase: S10 Curated data. Read CLAUDE.md, PROGRESS.md, PLAN.md D8, §2.4.

For the 504 words, write data/curated/504_lesson_XX.json in batches of 6 lessons (72 words) per
response. For each word: best 1–3 Persian meanings, a simple English definition, ONE ORIGINAL
example sentence (B1 level, everyday context, never from the 504 book), its natural Persian
translation (correct ZWNJ, Persian ی/ک), and the word family.
Merge into build_words.py (curated overrides automatic), run validate.py, re-seed.
Then print 30 random entries so I (a native Persian speaker) can spot-check them.
Stop after each batch and tell me how many remain, so I can continue in the next window if needed.
```

> Tip: if `/model` offers a cheaper model, switch to it for this session. If budget is short, skip it. The automatic meanings from S1 are enough for the demo.

---

### S11 — Deploy to your VPS (Day 3, W7)

```text
Phase: S11 Deploy. Read CLAUDE.md, PROGRESS.md, PLAN.md Part 8.
Prepare everything in deploy/ for my Ubuntu 24.04 VPS, per Part 8: nginx site config (/ → :3000,
/api/ → :8000 with the /api prefix stripped if the API expects that, /audio/ → static files, gzip,
client cache headers for audio), two systemd units (vazheban-api, vazheban-web), a production .env
template, a /healthz endpoint, and deploy/deploy.sh (git pull, uv sync, alembic upgrade, seed,
npm ci, npm run build, restart services) that is safe to run repeatedly. COOKIE_SECURE=false
(plain HTTP). Then give me the exact commands to type on the VPS, in order, in small numbered
blocks, and what each one should print. I will run them over SSH myself and paste you any error.
After it's up: a 5-step test checklist for my phone.
End with /handoff.
```

---

### S12–S13 — Promo video (Day 3, W8)

See Part 6 for the full spec. Prompts:

```text
Phase: S12 Promo capture + beats. Read CLAUDE.md, PROGRESS.md, PLAN.md Part 6.
1. Create promo/ as a Remotion project (blank template) and install Remotion's agent skills there.
2. promo/capture/: a Playwright script that logs into the demo account on the LOCAL app and records
   the clips listed in Part 6 at 1920×1080 and 390×844 (phone), deterministic, no cursor jitter.
3. promo/beats/analyze.py (uv, librosa): for EACH of public/music-1.mp3 and public/music-2.mp3,
   output beats-1.json / beats-2.json with tempo, beat times, and section boundaries (onset strength
   novelty). Print the BPM and the first 16 beats of each.
End with /handoff.
```

```text
Phase: S13 Promo composition. Read CLAUDE.md, PROGRESS.md, PLAN.md Part 6, promo/beats/beats-*.json.
Build the scenes in Part 6 as ONE Remotion composition that takes the track number as an input prop
(music file + beats file), cutting on beats, audio fade-in/out, Persian text with Vazirmatn (RTL),
palette from the app tokens. Scene lengths snap to each track's beats, so both versions fit their music.
Show me a still of each scene first, then render promo/out/vazheban-track1.mp4 and
promo/out/vazheban-track2.mp4. Render locally on my PC, not on the VPS.
```

---

### S14 — Documentation + final review (Day 3, W9)

```text
Phase: S14 Docs. Read CLAUDE.md, PROGRESS.md, PLAN.md Part 7, and docs/notes/ (accumulated by /handoff).
Write the docs exactly as listed in Part 7: 3–10 pages TOTAL, plain Markdown + Mermaid, concise.
Build them mostly from docs/notes/ and the code you can grep; don't re-read the whole repo.
Update README.md (what it is, how to run locally, screenshots). Then run /ponytail-review on the repo
and list must-fix items only.
```

---

## Part 6 — Promo video spec

- **Length:** 60–75 s (trimmed to the nearest musical phrase of each track).
- **Music:** two tracks, `promo/public/music-1.mp3` and `music-2.mp3`, provided by you (class presentation only). One video is rendered per track; scene lengths snap to that track's beats (`beats-1.json` / `beats-2.json`). Fade in 1.5 s, fade out 3 s. Keep text on screen ≥ 2 beats.
- **Formats:** 1920×1080, 30 fps. (Vertical 9:16 dropped — not needed for class.)
- **Look:** app palette (warm paper / ink / turquoise / saffron), thin technical line work, slow camera moves (scale 1.00→1.04), soft depth-of-field on device mockups. Calm, technological, no flashy transitions.

| # | Time | Scene | Content |
|---|---|---|---|
| 1 | 0–6 s | Ink | A single ink stroke draws the logo واژه‌بان; tagline fades in |
| 2 | 6–14 s | The problem | English words drift and fade; an Ebbinghaus curve draws itself downward. Text: «یاد می‌گیریم… و فراموش می‌کنیم» |
| 3 | 14–24 s | Placement exam | Phone mockup: Yes/No taps, result number counts up in Persian digits |
| 4 | 24–36 s | Word cards | Card flips, Persian meaning, 🔊 waveform, the "in movies" tab sliding up |
| 5 | 36–48 s | Memory Field | Dots sink, review taps lift them back up; slider scrubs 30 days |
| 6 | 48–56 s | Everywhere | Laptop + phone side by side, same progress, dark/light switch |
| 7 | 56–64 s | Under the hood | Minimal tech strip: Python · FastAPI · FSRS · Next.js · SQLite, drawn as a line diagram |
| 8 | 64–72 s | Call to action | Site address + QR code, «هر واژه، درست پیش از فراموشی» |

**Footage source:** the Playwright capture script (S12) on the seeded demo account, so it's reproducible. Render the device frames in Remotion (simple rounded rectangles; no Apple or other brand device art).

---

## Part 7 — Documentation spec

**Budget: 3–10 pages total** (about 500 words per page). English, plain Markdown in `docs/`, Mermaid diagrams (GitHub renders them). **Write as you go:** every `/handoff` appends short notes to `docs/notes/`, so S14 only condenses them.

| File | Pages | Content |
|---|---|---|
| `README.md` (repo root) | 1 | What it is, screenshots, how to run locally (3 commands each for backend/frontend/data) |
| `docs/architecture.md` | 2 | System diagram (§3.2), repo layout, data model (ER diagram), API table, why these technologies, how each part of the code works (module by module, 1–2 lines each) |
| `docs/algorithms.md` | 1–1.5 | FSRS memory model (stability, retrievability, formula of the installed version), mastered rule; placement exam maths with one worked example |
| `docs/under-the-hood.md` | 2–3 | ★ Low-level chapter (below) |
| `docs/deployment.md` | 0.5–1 | How it runs on the VPS (nginx, systemd, SQLite), how to redeploy |

### ★ `under-the-hood.md` — "What happens when you tap «خوب»"

One concrete event traced from finger to disk and back, with one sequence diagram and a small time-budget table. A short paragraph per step; light on hardware, focused on how the software runs on it:

1. **Hardware, briefly.** Phone SoC vs. the VPS's virtual CPU/RAM/SSD/NIC; fetch–decode–execute; CPU caches and locality; the GPU composites pixels.
2. **The browser.** Touch event → OS → browser main thread; the **JavaScript event loop** (call stack, task/microtask queues); React state update → reconciliation → commit; style → layout → paint → **GPU composite**; why `transform` animations skip layout.
3. **Persian text.** Unicode code points → UTF-8; the **bidi algorithm** (UAX #9) ordering RTL/LTR; **text shaping** (joining forms, ZWNJ) by an engine like HarfBuzz.
4. **The network.** DNS → **TCP** handshake → **HTTP** request → IP routing inside Iran to the VPS → **nginx** reverse proxy.
5. **The OS on the server.** **systemd** keeps processes alive; uvicorn **process**; **system calls**, **sockets and file descriptors**; **epoll** under Python's **asyncio event loop**; virtual memory and page cache.
6. **Python itself.** CPython **bytecode** interpreter, reference counting, the **GIL** and why async I/O still works; FastAPI dependency injection + Pydantic validation.
7. **The database.** SQLAlchemy → **SQLite** in-process library → **B-tree** pages, the `(user_id, due)` index, **WAL** journal and `fsync` for durability; ACID transaction for the review update.
8. **Security.** Argon2 (memory-hard hashing), JWT HMAC signature, cookie flags, parameterised queries vs. SQL injection, rate limiting; and why plain HTTP is acceptable only for a class demo.
9. **Back to pixels** and the time budget; why optimistic UI hides network latency.

---

## Part 8 — Deployment on your VPS

### 8.1 Environments

| Env | Where | Frontend | API | Database |
|---|---|---|---|---|
| Local (dev) | Your Windows PC | `npm run dev` → localhost:3000 | `uv run uvicorn` → localhost:8000 | `backend/vazheban.db` (SQLite) |
| Staging | Your PC, production build | `npm run build && npm start` | same | copy of the DB |
| Production | Iranian VPS, Ubuntu 24.04 | `next start` on :3000 (systemd) | uvicorn on :8000 (systemd) | `/srv/vazheban/data/vazheban.db` |

Staging is simply "run the production build on your PC once before deploying". For a private class project, a separate staging server isn't worth it.

### 8.2 What runs on the VPS

```
Internet ──HTTP:80──▶ nginx ──/──────▶ Next.js (next start, :3000)
                          ├──/api/──▶ FastAPI (uvicorn, :8000) ──▶ SQLite file
                          └──/audio/─▶ static mp3 files on disk
```

### 8.3 The one problem to plan for: downloads from inside Iran

When you set up and update the server, it must download packages from GitHub, PyPI (Python) and npm (Node). Some of these are filtered or sanctioned for Iranian IPs.

- **Don't run a full-tunnel VPN on the VPS.** It changes the server's routing and you can lose your SSH connection and your site's visitors with it.
- **Use the VPN only as a proxy for download commands.** Most VPN clients (e.g. v2ray/Xray-based ones) can run as a local **HTTP/SOCKS proxy** on the server (for example `127.0.0.1:10809`). Then only the commands you choose go through it:
  ```bash
  export HTTPS_PROXY=http://127.0.0.1:10809 HTTP_PROXY=http://127.0.0.1:10809
  git pull && uv sync && npm ci        # these go through the proxy
  unset HTTPS_PROXY HTTP_PROXY         # back to normal
  ```
  `deploy.sh` (made in S11) reads an optional `PROXY` variable and does this for you.
- **Ubuntu packages** (`apt`) usually work from Iranian mirrors without a proxy.
- **Fallback if downloads keep failing:** build on your PC and copy the result. On Windows: `npm run build` in `frontend/`, then `scp -r` the `.next`, `public`, `package.json`, `node_modules` folders to the VPS (or zip them). Same for the Python environment: copy `backend/` and run `uv sync --offline` if the cache is there.

The app itself needs **no** foreign services at runtime: fonts, audio and word data are all on your server. Only the YouGlish tab needs YouTube, which users in Iran open with their own VPN.

### 8.4 First-time setup (S11 gives you the exact commands)

1. Buy the VPS: Ubuntu 24.04 LTS, ≥ 2 GB RAM, ≥ 2 vCPU, ≥ 20 GB disk. Note its **IP**, **root password** or SSH key.
2. From Windows PowerShell: `ssh root@<IP>` (OpenSSH is built into Windows 11).
3. On the VPS: create a normal user, enable the firewall (allow SSH and HTTP only), install `nginx`, `git`, Node.js LTS, `uv`, `python3`.
4. Set up the VPN client as a local proxy (8.3), only for setup/updates.
5. `git clone` your private repo (use a GitHub **personal access token** as the password, since GitHub doesn't accept account passwords over HTTPS) into `/srv/vazheban`.
6. Copy `data/build/audio/` from your PC if it's not in git (`scp -r`).
7. Run `deploy/deploy.sh`, install the nginx site and systemd units, start them.
8. Open `http://<IP>` on your phone. Create the demo account with `demo_seed`.

### 8.5 Updating later

On your PC: commit and `git push`. On the VPS: `cd /srv/vazheban && PROXY=http://127.0.0.1:10809 ./deploy/deploy.sh`.

### 8.6 If it ever becomes public (not needed now)

- Get a domain and HTTPS (Let's Encrypt `certbot`), then set `COOKIE_SECURE=true`.
- Back up the SQLite file daily (`sqlite3 vazheban.db ".backup backup.db"`).
- Add a privacy page; keep "Powered by YouGlish" and links to YouTube's Terms and Google's Privacy Policy (YouGlish's policy); credit NGSL (CC BY-SA) and the dictionary sources.
- Many simultaneous writers → move to PostgreSQL (only the database URL changes, thanks to SQLAlchemy).

---

## Part 9 — Risks, fallbacks, and what to cut first

| Risk | Fallback |
|---|---|
| Pro usage runs out mid-day | Follow the cut list below; do manual testing/data review during the wait; extra usage only if you choose |
| 504 lesson list not found in machine-readable form | Use VahidN's essential-words list for the 504 bank without lesson numbers; group by alphabetical/frequency into 42 sets |
| YouGlish quota/limits during demo | Deep-link buttons still work; prepare one pre-opened tab |
| VPS downloads blocked (GitHub/PyPI/npm) | Proxy mode from 8.3, or build on your PC and copy (8.3 fallback) |
| Deploy problems on Day 3 | Present from your laptop on localhost (keep the demo seed); the promo is recorded locally anyway |
| Class network can't reach the VPS | Present from localhost on your laptop |
| Persian text rendering bugs | `<bdi>` + logical properties + the bidi checklist in S9 |

**Cut list (cut from the top first):** F14 typing mode → F15 PWA → S10 curated layer (automatic meanings stay) → F10 sawtooth chart → landing animation (static hero) → heatmap (simple streak number). **Never cut:** placement exam, study loop, Memory Field, RTL correctness, docs `under-the-hood.md`.

---

## Appendix A — Files to copy into the repo

### `CLAUDE.md`

```markdown
# Vazheban — rules for Claude Code

Persian-first (RTL) English vocabulary app. Full spec: PLAN.md (read only the sections the
current prompt names). Session log + next steps: PROGRESS.md (read first, every session).

## Stack
backend/: Python 3.12, FastAPI, SQLAlchemy 2, Alembic, fsrs, pytest — run with `uv run …`
frontend/: Next.js App Router, TypeScript, Tailwind, TanStack Query, Motion, D3 — `npm run …`
data/: Python pipeline → data/build/words.json   promo/: Remotion   docs/: short Markdown
Dev machine: Windows 11 (PowerShell / Git Bash). Production: Ubuntu VPS, nginx + systemd, SQLite.

## Commands
backend:  uv run pytest · uv run uvicorn app.main:app --reload · uv run python -m app.seed
frontend: npm run dev · npm run build · npm run lint · npx playwright test
data:     uv run python data/scripts/build_words.py · uv run python data/scripts/validate.py

## Rules
- One phase per session. Plan first for multi-file changes. Stay inside the phase's scope.
- Python owns business logic (SRS, placement, stats). Frontend never re-implements it.
- UI text is Persian with correct ZWNJ and ی/ک; English words wrapped in <bdi>. CSS logical
  properties only (no left/right). Persian: no letter-spacing, no italics.
- Never copy text from the 504 book or any copyrighted source; only word lists + our own sentences.
- No runtime calls to foreign services except the optional YouGlish widget (site must work in Iran).
- Keep docs short (3–10 pages total). Spend tokens on the app, not prose.
- Secrets only via env vars. Never commit .env.
- Verify your work: run the tests/lint/build that cover what you changed before saying done.
- If something needs my action (download, account, dashboard click), stop and tell me exactly what.
- Architecture or algorithm changes → add a note in docs/notes/ (the /handoff skill does this).
```

### `PROGRESS.md`

```markdown
# Progress log

## Confirmed decisions
(S0 fills this from PLAN.md Part 0)

## Status
| Session | Status | Notes |
|---|---|---|
| S0 | ⏳ | |

## Next session
S1 — Data pipeline

## Known issues / TODO
```

### `.claude/skills/handoff/SKILL.md`

```markdown
---
name: handoff
description: End-of-session handoff. Updates PROGRESS.md and docs notes, then commits. Use when the user types /handoff.
disable-model-invocation: true
---

1. Run the tests/lint/build relevant to this session; report pass/fail honestly.
2. Update PROGRESS.md: mark this session's row, add 2–5 bullet notes (what was built, decisions,
   anything unfinished), set "Next session", add known issues.
3. Append to docs/notes/<session-id>.md: architecture/algorithm decisions made and WHY, new modules
   and what they do, any low-level details worth explaining in the docs (concise bullets).
4. git add -A && git commit -m "<session-id>: <one-line summary>"
5. Reply in this exact shape:
   - What was built (≤3 lines)
   - Test it yourself (≤5 numbered steps)
   - **▶ Your next step:** one unambiguous instruction, e.g. "Type /clear, then paste the S3 prompt
     from PLAN.md", or "Download X into data/sources/, then type: done", or "Usage is low: stop here,
     next window starts ~HH:MM, then /clear and paste S5". If the next prompt is in PLAN.md, name it.
```

### `.claude/settings.json`

```json
{
  "permissions": {
    "allow": [
      "Bash(uv run *)",
      "Bash(uv sync *)",
      "Bash(uv add *)",
      "Bash(npm run *)",
      "Bash(npm install *)",
      "Bash(npx playwright *)",
      "Bash(npx remotion *)",
      "Bash(git status)",
      "Bash(git diff *)",
      "Bash(git add *)",
      "Bash(git commit *)"
    ],
    "deny": [
      "Read(./.env)",
      "Read(./**/.env)",
      "Bash(git push --force *)"
    ]
  }
}
```

If the rule syntax gives an error in your version, add the same rules interactively with `/permissions`.

---

## Appendix B — Sources

**Claude Code and skills**
- Claude Code docs index: https://code.claude.com/docs/llms.txt (best practices, CLAUDE.md, skills, plugins, usage)
- ponytail: https://github.com/DietrichGebert/ponytail
- unslop: https://github.com/heydamir/unslop
- anti-slop: https://github.com/miqdadbadjuber/anti-slop
- Remotion Agent Skills: https://www.remotion.dev/docs/ai/skills

**Data**
- NGSL (CC BY-SA 4.0): https://www.newgeneralservicelist.com/new-general-service-list
- English→Persian dictionaries (Apache-2.0): https://github.com/vahidn/englishtopersiandictionaries
- Free Dictionary API: https://dictionaryapi.dev/
- A 504 app repo to check for the lesson list: https://github.com/BumbuKhan/504-absolutely-essential-words-mobile-app

**Algorithms and research**
- py-fsrs: https://github.com/open-spaced-repetition/py-fsrs · https://pypi.org/project/fsrs
- Vocabulary size testing (VST, bands, sampling): McLean & Kramer, *The Creation of a New Vocabulary Levels Test* — https://teval.jalt.org/sites/default/files/19-02-1_McLean_Kramer.pdf

**Video clips**
- YouGlish widget + policy: https://youglish.com/api/doc/widget · JS API: https://youglish.com/api/doc/js-api

**Fonts**
- Vazirmatn font: https://fonts.google.com/specimen/Vazirmatn
