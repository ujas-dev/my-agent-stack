---
description: Implement the approved task list with TDD.
---

# implement — Implement the approved task list with TDD

Write code test-first, only inside approved files.

**What it does**
- Takes an approved task list (from `spec-to-tasks` / `plan`)
- For each task: Red (failing test) → Green (minimal code) → Refactor (tests still pass)
- Stays inside the listed files — no drive-by refactors, no new deps without approval
- Reports every file touched and real test output (command, exit code, tail)
- Stops and asks if a task needs behavior outside the approved scope

**CLI**
- `agent-stack implement` — run the current approved task list
- `agent-stack implement --task=3` — run one numbered task

**Rules**
- TDD loop: failing test first, minimal code second, refactor third
- No new npm/pip/cargo dependencies without explicit user approval
- Paste real test output — never claim "tests pass" without running them

Output: implementation report with files touched, test results, and any blockers.
