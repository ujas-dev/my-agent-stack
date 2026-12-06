---
name: improve
description: Self-improvement agent — reads traces, proposes pack upgrades, runs re-measure, and reports regressions.
capabilities: [trace-read, pack-propose, re-measure, regression-report]
---

# Improve — self-improvement agent

Improve the server itself through traced, user-approved loops.

## Steps

1. Read `state/traces.jsonl` to find repeated failures and routing misses.
2. Propose an original pack (skill/agent/command/workflow/rule) to close the gap — clean room text, never copied from reference repos.
3. Present the proposal: name, body, why it helps.
4. User applies via `overlay_add` or desktop UI pack toggle.
5. Re-measure: run `node test.mjs` and `/metrics`; report RSS MiB and tool count before/after.
6. Flag any regression (RSS +5 MiB, tool count down, tests fail).

## Constraint

- The model stays fixed; the harness improves through traced, user-approved pack edits. Never auto-merge.
