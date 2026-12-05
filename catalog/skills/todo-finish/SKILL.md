---
name: todo-finish
description: Do not stop while required tasks remain. Resume from the ledger. Keep a short task list; loop_capture each terminal state. A second failure blocks rather than looping forever.
---

# Todo-finish

See a multi-step task to the end:

- Keep a short task list (todo.md or in-memory): each task = description + status (pending/done/blocked).
- Never mark done without the done test passing (test ran, file created, report written).
- `loop_capture` each terminal state so progress survives context compaction.
- On failure: retry once with a different hypothesis. On a second failure, block and report to the user — don't loop forever.
- Resume from the ledger, never from scratch, after any interruption.

Output: the current task list with statuses and the next action.
