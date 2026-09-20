---
name: loop-recovery
description: Use whenever an LLM response stops early - token limit, rate limit, or network cut - so work resumes EXACTLY where it stopped until the whole task is complete
---

# Loop Recovery

## Overview

An interrupted response is not a failed task. Preserve, resume, stitch, verify - loop until done.

**Core principle:** never restart from scratch. The last complete token is the
anchor; everything before it is banked progress.

## Detection signals

- `stop_reason` = `length`, `rate_limit`, `max_tokens`, or connection drop
- Output ends mid-code-block (unclosed ``` fence), mid-sentence, or mid-JSON
- Structured output fails validation because fields are missing at the end
- Response ends but the task's acceptance criteria are not yet met

## Recovery protocol

1. **PRESERVE** - save the partial output verbatim before anything else.
2. **ANCHOR** - identify the last fully-formed unit (line / sentence / closed block).
3. **RESUME** - re-invoke with: "Continue EXACTLY from where this stopped. Do NOT
   repeat earlier content. Last completed unit: `<quote anchor>`. Remaining work:
   `<rest of plan>`." Include the partial output as context.
4. **STITCH** - concatenate banked + resumed output; delete any overlap around the
   anchor (compare the first ~200 chars of the continuation against the tail).
5. **VERIFY** - check stitched result against the task's acceptance criteria
   (valid JSON/YAML parses, fences balanced, all checklist items present).
6. **LOOP** - if still incomplete or cut again, repeat from step 3.
   Max 5 recovery rounds, then escalate to the parent/orchestrator with the ledger.

Rate-limited resumes wait out the retry window (respect `retry-after`) instead of
hammering the provider.

## Progress ledger (for parent-child handoff)

```
TASK: <id>
DONE: [steps 1..k completed + outputs]
PARTIAL: step k+1, anchor = <exact quote>, banked bytes = <n>
NEXT: step k+1 continuation instruction
CRITERIA: <acceptance checklist with pass/fail state>
```

A child that gets interrupted returns THIS LEDGER, not silence. The parent can
re-dispatch any fresh child with it and lose nothing.

## Anti-patterns

- Restarting the task from zero after a truncation
- Accepting unparseable/stitched-looking JSON without verification
- Resuming without an explicit anchor (causes duplicated sections)
- Endless silent retries - escalate with the ledger instead
