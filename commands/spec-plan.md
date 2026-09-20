---
description: Research the codebase and turn an approved spec into plan.md + tasks.md. Usage /spec-plan <feature-slug>
---

Feature: $ARGUMENTS

1. Dispatch the researcher subagent on the modules named in specs/$1/spec.md.
   Require file:line evidence for every fact.
2. Load skills/spec-driven-workflow stage 3-4 and produce:
   - specs/$1/plan.md (architecture, real paths, risks)
   - specs/$1/tasks.md (numbered, each task independently verifiable, allow-listed
     files, mapped to its proving test)
3. Every task must be small enough for one implementer session and must respect
   skills/minimal-diff.

Present tasks.md for my approval. No implementation yet.
