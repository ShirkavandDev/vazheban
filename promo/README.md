# Vazheban promo (Remotion)

Spec: PLAN.md Part 6. Run everything locally on the PC (not the VPS).

```bash
npm install
npm run dev            # Remotion Studio
npm run lint           # eslint (src, capture) + tsc
```

**Clips** (`capture/`): start the backend (`cd backend && LOGIN_RATE_PER_MIN=1000 uv run uvicorn app.main:app --port 8000`)
and a production frontend (`cd frontend && npm run build && npm start`), then:

```bash
npm run capture                                   # all clips, desktop + phone (~4 min)
npm run capture -- --device phone --only study    # some of them
```

Writes `public/clips/<desktop|phone>/<clip>.mp4` (30 fps H.264) + `.json` (tap/drag/scroll events
in CSS px) and `public/clips/manifest.json`. Re-seeds the demo user first (`--no-reset` to skip).
Clips are gitignored: re-run the script to get them back.

**Beats** (`beats/`): `npm run beats` → `beats/beats-1.json`, `beats/beats-2.json`.
**Lyrics** (`beats/`): `npm run lyrics` → `beats/lyrics-2.json` (when the singer sings a word from
the app's vocabulary; downloads the whisper `base.en` model, ~145 MB, on first run).

**Video** (`src/`): one composition `Promo` with props `{ track: 1 | 2, siteUrl }`; cuts snap to
`beats/beats-<N>.json` (see docs/notes/S13.md). Needs the clips in `public/clips/`.

```bash
npm run dev                                       # Studio: pick track in the props panel
npm run stills -- --track 2 --at 0.7              # out/stills/track2-<i>-<scene>.png
npm run render                                    # out/vazheban-track1.mp4 + track2.mp4 (~min each)
npm run render -- --track 1 --site http://example.ir/
```
