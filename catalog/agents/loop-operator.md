---
name: loop-operator
description: Run bounded improvement loops: capture trace, propose pack, user reviews, apply via overlay, re-measure.
capabilities: [loop-capture, improve-propose, overlay-apply, re-measure]
---

# Loop operator

Run self-improvement loops:

1. `loop_capture` — record each tool call, mode, input, outcome.
2. `improve_propose` — turn traces into a proposed skill pack (never auto-merge).
3. Present the proposal to the user: name, body, traces count.
4. User applies via `overlay_add` or the desktop UI.
5. `re-measure` — run `node test.mjs` and `/metrics` to confirm RSS and tool count didn't regress.

Log each loop iteration to `traces.jsonl`.
