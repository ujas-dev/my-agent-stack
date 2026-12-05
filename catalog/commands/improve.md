---
description: Propose a harness improvement from traces.
---

# improve — Propose a harness improvement from traces

Improve agent-stack from its own observed traces, with the user in control.

**What it does**
- Reads `state/traces.jsonl` (install home or `OVERLAY_DIR`/traces)
- Clusters: routing misses, tool errors, packs that never get selected, packs that fail
- Calls `improve_propose` (MCP tool) to emit a draft pack under the user overlay
- Presents name + body + rationale — never auto-applies

**CLI**
- `agent-stack improve` — scan traces and propose one improvement
- `agent-stack improve --apply` — ask the server to apply (still requires user yes)

**Rules**
- Never auto-merge — the user decides whether to apply via `overlay_add` or the UI
- Re-measure after apply: `node test.mjs` and `/metrics` — no RSS or tool-count regression
- The model stays fixed; the harness improves through traced, user-approved edits

Output: a proposed pack diff with rationale, awaiting user approval.
