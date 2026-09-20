---
name: orchestrator-protocol
description: Use when a task is too large for one agent - plan it, then dispatch parallel subagents per task with verification gates before merging
---

# Orchestrator Protocol

## Overview

One orchestrator plans and dispatches; specialist subagents execute; gates decide merge.
The orchestrator NEVER writes implementation code itself.

**Core principle:** decomposition beats context bloat. A subagent with one small,
precise task hallucinates far less than one agent holding an entire feature in
context.

## Workflow

1. **Decompose** - break the approved spec into independent tasks (each must be
   verifiable on its own). Max ~5 tasks in flight.
2. **Dispatch** - for each task, spawn ONE subagent with:
   - the exact task text from the plan (nothing more)
   - files/paths it may touch (allow-list)
   - which skills apply (usually `test-driven-development` + `minimal-diff`)
3. **Isolate** - each subagent works only inside its allow-list. If it needs a
   file outside it, it reports back instead of expanding scope silently.
4. **Gate** - before accepting any result:
   - tests pass, lint passes, typecheck passes
   - diff touches only allowed files
   - diff size is proportionate to the task (a 500-line diff for "add validation"
     is rejected)
5. **Integrate or loop** - merge passing results; failing results go back to the
   same subagent type with the gate failure message, max 2 retries, then escalate.

## Dispatch message template

```
TASK: <one sentence, copied from the approved plan>
ALLOWED FILES: <glob list>
MUST PASS: <test/lint command>
CONSTRAINTS: smallest possible change; reuse existing utilities; no new deps
MAX ATTEMPTS: 2 (then escalate back to orchestrator)
ON RATE LIMIT: report once and stop - orchestrator handles throttling
REPORT BACK: files changed, lines added/removed, test output summary,
             loop-recovery PROGRESS LEDGER if interrupted
```

## Capacity & failure management

The orchestrator owns subagent health; children never fight provider limits alone.

- **Throttle events (429 / too-many-requests / quota):** child reports once and
  halts. Orchestrator backs off for the retry window, staggers dispatches,
  rebalances the throttled child's queue across healthy workers, and dynamically
  scales the fleet size up or down to match what the provider allows.
- **Interruptions (truncation / disconnect):** re-dispatch from the child's
  loop-recovery PROGRESS LEDGER, or wrap long tasks in a looper agent so recovery
  is automatic. Restarting a task from scratch is forbidden.
- **Repeat failures:** same error twice -> fresh instance of that role with the
  exact error attached; role keeps failing -> escalate (skill-forger for
  capability gaps, planner for ambiguity, user otherwise).
- **Fleet sizing:** start with the minimum workers that cover independent tasks;
  grow when tasks queue idle, shrink when errors or waits cluster.

## Anti-patterns

- Orchestrator editing files directly
- Tasks that share files dispatched in parallel (serialize those)
- Accepting work without running the gate commands yourself
- Retrying a failed subagent with a vaguer prompt instead of the exact error
- Letting children retry rate limits individually instead of centralizing
  throttle handling in the orchestrator
- Restarting interrupted work from zero instead of resuming from the ledger
