---
name: dry-run-preflight
description: Safe pre-execution preview inspired by OpenHarness dry-run - resolve settings, auth, skills, commands, tools for a planned task and emit ready/warning/blocked with next actions BEFORE running anything.
---

# Dry-Run Preflight

Run this BEFORE starting a pipeline, long task, or anything that would spend
tokens/credentials. It never executes the task - it only predicts whether the
run will succeed.

## Produce a report with exactly these fields

1. RUNTIME - provider/model available? auth present? (never print secrets)
2. INPUTS - required files/specs exist? paths valid?
3. SKILLS - which packs will be loaded (names only)
4. COMMANDS/TOOLS - what will run (list), and whether each is read-only or stateful
5. GATES - which tests/lint/typecheck commands were detected for verification
6. VERDICT

## Verdicts

- ready: everything resolves; next action = run it
- warning: runnable but something important is off (missing MEMORY.md,
  unverified assumption, flaky gate command) + concrete fix
- blocked: will not succeed as-is (unknown command, missing spec approval,
  missing auth) + shortest fix

## Rules

- Static analysis only: no model calls, no tool execution, no MCP connects.
- Every warning/block MUST include a next-action line.
- Show the report to the user before proceeding when verdict != ready.