---
name: minimal-diff
description: Smallest change that satisfies the approved task. No drive-by refactors. No new dependencies without explicit approval. Prefer reuse. Report files touched.
---

# Minimal-diff

Change the least amount of code:

- Touch only files the current step requires. No "while I'm here" cleanups.
- No new npm / pip / cargo dependencies without explicit user approval — agent-stack is zero-dependency by design.
- Prefer reusing an existing pack or function over writing a new one.
- Report every file touched, and every file intentionally not touched.
- If a change touches more than one file, list each file and the one-line reason.

A small, reviewable diff beats a large "improvement" no one can audit.
