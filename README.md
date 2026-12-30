# Vazheban (واژه‌بان)

A Persian-first (right-to-left) web app for learning English vocabulary. It estimates how many
words you know, then schedules each word for review shortly before you would forget it.

**Live:** https://vazhebaan.ir

[![Promo video: click to play it with sound](docs/media/promo-preview.webp)](https://cdn.jsdelivr.net/gh/ShirkavandDev/vazheban@master/docs/media/vazheban-promo.mp4)

*Click the preview to play the full video (2:15, with sound).*

## What it does

- **Placement exam** (about 4 minutes): 60 real words and 20 made-up ones, then adaptive
  multiple choice. The result is a vocabulary size with a ± range.
- **Words in real speech**: YouTube clips on the card, plus links to movie lines on PlayPhrase and Yarn.
- **Spaced repetition** with FSRS-6. Each rating button shows when the word will come back.
- **Memory Field**: every word is a dot on its own forgetting curve, with a slider for the next 30 days.
- **3,000 words** with Persian meanings, definitions, IPA and audio. The "504" words are curated,
  with original example sentences.
- Exams on your own words, a dashboard with a Jalali heatmap, dark mode.

## How it is built

| Part | Stack |
|---|---|
| `backend/` | Python 3.12, FastAPI, SQLAlchemy 2, Alembic, SQLite (WAL), `fsrs` |
| `frontend/` | Next.js, React, TypeScript, Tailwind, TanStack Query, Motion, D3 scales |
| `data/` | Python pipeline that builds and validates `words.json` |
| `deploy/` | nginx, systemd and an idempotent `deploy.sh` for one Ubuntu VPS |
| `promo/` | The promo video, written in React with Remotion |

All scheduling, scoring and statistics live in Python. The frontend never repeats a formula: its
API types are generated from the backend's OpenAPI schema.

## Run it locally

```bash
cd backend && uv sync && uv run python -m app.seed && uv run uvicorn app.main:app
cd frontend && npm ci && npm run dev      # second terminal, http://localhost:3000
```

Tests: `uv run pytest` in `backend/`; `npm test`, `npm run lint` and `npx playwright test` in `frontend/`.

## More

[Update the server](deploy/UPDATE.md) · [Server runbook](deploy/README.md) ·
[Design notes](docs/notes) · [Data sources and licences](data/SOURCES.md)

## Original prompt

The project started from this prompt:

I'm a computer engineering student.
I want a large-scale project for my university course, and I want to use Claude Code to implement it. You should understand what I need, ask me questions to fill the gaps of understanding, and also use your own creativity to generate a roadmap and well-engineered prompt in an MD file.

The project is a website for English learning. The audience of this website are Persian speaking people that want to improve their vocabulary skills and learn new words. I also need an animated showcasing of the website for advertisement. the animation should have an Iranian music, with calm and also technological vibe (I suggest the musics of the artist "Mim Rasouli"(best song I could find: https://soundcloud.com/mimrasouli/donttakeyourlovetohollywood, if not good, then: https://soundcloud.com/mimrasouli/footbalista), they fit the mood). the project should be well-documented too, mentioning how the architecture is implemented, what the code does, and also description of low-level events that are happening (it should mention the concepts of computer science and engineering that make a website run. a little mention of hardware, and a focused mention of how the software is running on the computer for example)

I'm not totally familiar with Claude Code, and how we can get it to work properly and most efficiently (if any specific workflow is required). So I want you to also guide me on how to do that. Though I have heard about some skills that are useful for this case, which I am not sure of their performance and impact, so I want you to use the best possible skills, agentic system, or anything to write the guid. My suggestions are: 
https://github.com/heydamir/unslop
https://github.com/miqdadbadjuber/anti-slop
https://github.com/DietrichGebert/ponytail

The English learning app should have these futures at least, you can use your creativity to change these are add better stuff:
- it should give an exam from to user to see what words they know, to have an estimation of their vocabulary level
- it should have different word banks and levels (for example all essential words from the 504 should be included at least)
- it should support from a graphical display of the "Spaced Repeatation" technique, and each word should be treated as a "card", which has the necessary info on it. plus a video of that word being used in movie quotes, you may use for example APIs of anything that enables us to do this (must be free to use). an example of such services is playphrase.me
- prioratize Python over everything else. BUT, do not limit your quality because it isn't in Python. you are free to use ANY technology and language you want for maximum quality. the frontend also matters a lot! use scientific and experimental findings of how a good frontend should look and be designed.
- compatibility with both phone and PC is required
- users should be able to login, and track their progress. using spaced repeatation method (you can be creative with how the graphical implementation will look like, for example you may put word cards on ebbinghaus forgetting curve, ask user the words they already learned again and again until they 100% remember it.
- the website should be compatible with Persian elements and stuff. it should look good and also correct of course.
you are free to use maximum creativity and change anything in the plan, but ask me first.
also it should in the end provide a guide on how this website should be staged and be provided to users.
make sure you ask me for any info or material of anything you needed from me. you may interview me whenever needed
