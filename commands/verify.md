---
description: Run all verification gates and adversarial review on current uncommitted changes. Usage /verify [optional focus area]
---

Focus: ${1:-all uncommitted changes}

1. Detect and run the project's test, lint, and typecheck commands (read package
   manifests / Makefile / CI config to find them). Paste real outputs.
2. Enforce guardrails/GUARDRAILS.md sections 1-5 on the diff (secrets scan,
   input validation at trust boundaries, destructive-action confirmations,
   dependency hygiene, merge checklist).
3. Dispatch the reviewer subagent on `git diff` against the governing spec/task
   with the full rejection checklist (scope, size, tests, hallucination scan,
   style).
4. If anything fails: list exactly what failed and which agent/skill must fix it.
   Do not fix it yourself unless I say so.
