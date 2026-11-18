---
description: Audit an answer or change for unsupported claims, stale evidence, scope drift, and missing uncertainty.
---

# Evidence audit

Use `evidence-auditor` and `evidence-first-answering`.

Return:

1. The user's requested outcome.
2. Claim-by-claim evidence with file paths/lines or source URLs and revisions.
3. Unsupported or stale claims marked `UNVERIFIED`.
4. Scope drift and contradictions.
5. A final `PASS`, `REVISE`, or `BLOCK` decision.

Do not repair unsupported claims by inventing evidence.
