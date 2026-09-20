---
name: memory-protocol
description: Persistent cross-session memory via project MEMORY.md - read at session start, update after milestones. Use to preserve decisions, facts, and open questions across sessions.
---

# Memory Protocol

Inspired by OpenHarness MEMORY.md pattern. Goal: agents never re-learn the
same things or contradict earlier decisions.

## Read (session start)

1. If MEMORY.md exists at repo root (or specs/MEMORY.md), read it FIRST.
2. Treat its Decisions/Facts sections as binding context unless the user
   explicitly overrides.

## Write (after milestones)

Update MEMORY.md ONLY after: approved spec, merged change, resolved bug,
or a user-stated decision. Append under the right heading, newest first,
one line each:

`
# Project Memory
## Decisions
- 2026-08-23 | Auth: use session cookies, not JWT (user decision)
## Facts
- payments service exposes /v1/charges only (verified src/payments/api.py:12)
## Open Questions
- retry policy for webhook deliveries unresolved
`

## Rules

- Facts need evidence (file:line) - no memory of unverified claims.
- Never store secrets/credentials in MEMORY.md.
- Keep total file under ~200 lines; prune stale entries on write.
- Conflicts between MEMORY.md and current user instruction: user wins,
  then update the entry.