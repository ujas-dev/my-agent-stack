---
name: harness-evolve
description: Propose file-level harness edits from traces. The model stays fixed — evolve the packs and scripts, not the LLM. Read traces.jsonl, cluster routing misses and tool errors, call improve_propose; never auto-merge. User applies via overlay.
---

# Harness-evolve

Evolve the agent-stack harness itself (CLI, server, packs) from observed traces:

1. Read `traces.jsonl` (state/traces.jsonl in the install home).
2. Cluster recurring failures: routing misses, tool errors, packs that are never selected, packs that fail repeatedly.
3. Propose a file-level change: new pack, pack body edit, CLI flag, server route, UI panel.
4. Call `improve_propose` (never auto-merge) to produce a draft under the user overlay.
5. Present the diff to the user; they apply via `overlay_add` or the desktop UI.
6. Re-measure: `node test.mjs` and `/metrics` — RSS and tool count must not regress.

The model stays fixed. The harness improves through traced, user-approved edits.
