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