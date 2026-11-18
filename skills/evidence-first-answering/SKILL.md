---
name: evidence-first-answering
description: Prevent unsupported AI claims by separating facts, inferences, recommendations, and unknowns, with source-backed evidence and explicit uncertainty.
license: MIT
metadata:
  origin: agent-stack
  inspired_by: addyosmani/agent-skills@0.6.13, obra/superpowers@v7.0.0
---

# Evidence-first answering

Use this skill whenever the answer depends on repository behavior, current
documentation, external research, counts, versions, or a user's exact scope.

## Procedure

1. Restate the requested outcome in one sentence.
2. Inspect the relevant files or authoritative sources before making factual
   claims.
3. Separate the draft into four buckets:
   - **Observed:** directly supported by opened files or returned tool output.
   - **Inferred:** a reasoned conclusion that is not directly stated.
   - **Recommended:** a proposed next step or design choice.
   - **Unknown:** missing, stale, inaccessible, or contradictory information.
4. Attach evidence to every observed claim. Use `path:line` for repository
   evidence and URL plus revision/date for external evidence.
5. If evidence is missing, say `I cannot verify this` instead of filling the
   gap with a likely answer.
6. Check the final response against the user's requested scope and remove
   unrelated improvements.

## Accuracy gate

Do not claim completion, correctness, or freshness unless the corresponding
check was run in the current task. Report skipped checks and their risk.
