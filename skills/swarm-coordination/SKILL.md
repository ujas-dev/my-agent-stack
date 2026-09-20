---
name: swarm-coordination
description: Multi-agent team patterns - team registry, shared task board, background task lifecycle, inter-agent messaging and worktree isolation. Load when coordinating 2+ subagents or long parallel jobs.
---

# Swarm Coordination (OpenHarness swarm pattern, portable)

## Team registry

Create specs/team-registry.md listing every active teammate:
name | role | status(running/idle/done/killed) | current task | files owned.
Update after EVERY state change. Master is always entry 0.

## Shared task board

One line per task in specs/team-tasks.md:
[id] [status todo|running|blocked|done] [owner] [one-line summary]
Only the owning agent flips its own status. Blocked requires reason.

## Messaging

- Parent -> child: new instructions wake an idle child.
- Child -> parent: result OR ledger OR escalation - never silence.
- Peer-to-peer: route through parent unless files are disjoint.

## Isolation

- Parallel children must own disjoint file sets (master enforces).
- Long jobs: request worktree/branch isolation from the host when available;
  otherwise serialize.
- Background lifecycle: register start time; parent polls; killed jobs get a
  ledger entry so any fresh agent resumes losslessly.

## Guardrails

All GUARDRAILS.md rules apply per teammate. Rate limits bubble to master -
never retried inside a teammate.