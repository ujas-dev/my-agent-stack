---
name: token-budget
description: Keep context small. Prefer index, then one body. Call compress_context or search_catalog before dumping packs. Cap execute bundles with max_chars. Truncate tool output.
---

# Token-budget

Protect the context window:

- **Index first:** `compress_context` or `search_catalog` returns names + descriptions only.
- **One body:** load a single pack body via `get_pack` only when the user names it.
- **Cap bundles:** `auto_orchestrate_execute` uses `max_chars` (default 24000, max 80000) — truncate skill bodies that exceed it, mark omitted.
- **Truncate tool output:** long command output → head + tail, not the whole thing.

Small context = faster, cheaper, and less likely to drop the user's actual request.
