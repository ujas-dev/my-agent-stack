---
description: Orchestrator dispatches approved tasks to parallel subagents with gates. Usage /dispatch <feature-slug> [task numbers]
---

Run as orchestrator using skills/orchestrator-protocol on specs/$1/tasks.md
(tasks: ${2:-all remaining unchecked}).

For each task: dispatch one implementer subagent (TDD + minimal-diff binding),
with explicit allowed-files and gate commands. Run gates yourself on every result.
Send failures back with exact error output (max 2 retries). Dispatch reviewer
subagent on every green diff against its task text. Mark tasks done only after
reviewer approval. Serialize any tasks sharing files.

Finish with the summary table: task | verdict | +/- lines | gate status.
