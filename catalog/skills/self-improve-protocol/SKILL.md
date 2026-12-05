---
name: self-improve-protocol
description: Turn traces into a proposed pack diff. Never auto-merge. Read traces, cluster routing misses and tool errors, call improve_propose; user applies via pack overlay or UI.
---

# Self-improve-protocol

Improve agent-stack from its own traces:

1. Read `state/traces.jsonl` in the install home (or `OVERLAY_DIR`/traces).
2. Cluster: which queries routed to SOLO but should have hit a skill? Which tools errored? Which packs are missing?
3. Propose one new or revised pack — clean room text, never copied from a reference repo.
4. Call `improve_propose` (MCP tool) to emit a draft under the user overlay.
5. **Never auto-merge.** Present name + body + rationale; the user decides.
6. User applies via `overlay_add` or the desktop UI pack toggle.
7. Re-measure: `node test.mjs` and `/metrics` — confirm no RSS or tool-count regression.

The server improves through traced, user-approved pack proposals — not magic.
