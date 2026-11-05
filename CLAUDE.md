# Vazheban — rules for Claude Code

Persian-first (RTL) English vocabulary app. Full spec: PLAN.md (read only the sections the
current prompt names). Session log + next steps: PROGRESS.md (read first, every session).

## Stack
backend/: Python 3.12, FastAPI, SQLAlchemy 2, Alembic, fsrs, pytest — run with `uv run …`
frontend/: Next.js App Router, TypeScript, Tailwind, TanStack Query, Motion, D3 — `npm run …`
data/: Python pipeline → data/build/words.json   promo/: Remotion   docs/: short Markdown
Dev machine: Windows 11 (PowerShell / Git Bash). Production: Ubuntu VPS, nginx + systemd, SQLite.
Production server (ArvanCloud, live since S11): everything about it is in deploy/README.md —
read it before any deploy/server question. The VPS can't download from PyPI (use make-wheels.sh).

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