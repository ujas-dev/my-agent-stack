---
name: background-scheduling
description: Safe patterns for scheduled and background agent tasks (cron-style recurring work, long-running jobs) - definition, isolation, and guardrail requirements. Inspired by OpenHarness Cron/Task tools.
---

# Background Scheduling

For any task the user wants to run on a schedule or in the background.

## Before defining

1. Dry-run-preflight the underlying command first - never schedule an
   unverified job.
2. Confirm with the user: exact schedule (timezone!), scope, output destination,
   and failure notification path.

## Definition checklist

- Idempotent: re-running must not duplicate side effects.
- Timeout + retry policy stated (max attempts, backoff).
- Logs to a file, not just stdout.
- Secrets via environment/config - never inline in the command.
- Destructive commands require an explicit allowlist entry in guardrails
  (see GUARDRAILS.md section 3); otherwise blocked.

## Lifecycle

- Register the schedule in the project README or MEMORY.md (name, cadence,
  owner, last-run status).
- After each run: append one status line; on failure, escalate per
  loop-recovery instead of silent retries.
- Review schedules monthly - delete stale ones.