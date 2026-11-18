# Accuracy, scope, and harness contract

## What this project can enforce

The MCP server can make a client use a stronger protocol. A compliant client
can:

1. Start a `grounding_start` session with the exact user request and declared
   deliverables.
2. Register evidence through `grounding_register_evidence`. Repository files
   are read inside the authorized project root and hashed by the server.
3. Submit structured claims through `grounding_submit`.
4. Receive `PASS` or `REVISE` based on evidence references, claim types, and
   requested scope.
5. Register repeated benchmark cases and receive separate `pass_at_1`,
   `pass_at_k`, and `pass_pow_k` metrics through `benchmark_report`.

The server stores sessions, evidence, receipts, and benchmark records as JSONL
under `/tmp/.agent/protocol` by default. Configure
`AGENT_STACK_PROTOCOL_DIR` when a persistent store is appropriate.

## What this project cannot guarantee

No MCP server can force an arbitrary model to be truthful, obey a prompt, use
only one tool, disclose every claim, or produce the highest possible benchmark
score. A model can ignore returned instructions or answer outside the protocol.

Therefore, a `PASS` receipt means only that the **submitted structured claims**
passed the deterministic checks. It does not prove that free-form prose contains
no omitted claims or that the captured evidence is complete or authoritative.

For a stronger guarantee, a trusted client gateway must refuse to display or
publish answers that do not have a valid receipt. This repository provides the
server-side protocol and receipts; it does not control every MCP client.

## How Ponytail is used

Ponytail is not imported as a Claude plugin, hook, board, telemetry system, or
runtime. Its useful engineering discipline is adapted into the stack:

- `skills/minimal-review/SKILL.md` applies the smallest-complete-change rule.
- `spec-to-code` and `fix-defect` now include a pre-implementation
  `minimal-complete-check`.
- `verify-loop` reviews callers, called functions, untouched consumers,
  configuration, and documentation outside the diff.
- Findings must state priority, location, behavior, problem, smallest fix, and
  consequence if skipped.
- All main code workflows require `Not checked` and `Risk` sections in the
  final report.

Minimalism never overrides security validation, error handling, accessibility,
observability, or required tests.

## Benchmark policy

The benchmark harness is designed to improve reliability rather than optimize a
single score. Cases should include:

- direct repository facts;
- missing or stale evidence;
- ambiguous scope;
- tempting unrelated work;
- requests where the correct answer is uncertainty;
- security-sensitive requests;
- repeated attempts for reliability metrics.

Promotion requires grader receipts and complete run metadata. A model or prompt
change that improves one benchmark but regresses grounding, scope adherence, or
verification should be held rather than promoted.
