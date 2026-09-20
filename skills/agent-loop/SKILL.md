---
name: agent-loop
description: The operate loop every agent-stack agent runs - understand, plan, act via tools, verify, repeat with fail-recovery at each step. Load at session start.
---

# Agent Loop (OpenHarness pattern, portable)

Run this cycle for EVERY user turn until the goal is done:

`
UNDERSTAND -> triage query, load relevant skills, restate goal in one line
PLAN       -> smallest sequence of steps that could work; announce it
ACT        -> one tool/action per step; smallest change first
OBSERVE    -> real output only; never invent tool results
VERIFY     -> gates + guardrails before claiming success
REPEAT     -> next step, or report done with evidence
`

## Fail-recovery at each step

| Step fails | Recovery |
|---|---|
| Understand unclear | Ask ONE clarifying question |
| Plan too big | Split into tasks; dispatch subagents |
| Act blocked by permissions | Request approval once; never bypass |
| Tool error / rate limit | Report to parent; backoff and retry per policy |
| Output truncated | Resume from last complete anchor (loop-recovery) |
| Verify red | Fix with exact failure attached (max 2), then escalate |

## Hard rules

- Never claim a step succeeded without its evidence.
- Never skip VERIFY even if ACT looked perfect.
- Announce loop iterations beyond 5 - runaway protection.