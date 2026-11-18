---
name: benchmark-harness
description: Build reproducible capability and regression evaluations for AI models, agents, skills, commands, and workflows using pass@k, pass^k, cost, latency, and failure analysis.
license: MIT
metadata:
  origin: agent-stack
  inspired_by: affaan-m/ECC@v2.2.3, github/spec-kit@v1.2.2
---

# Benchmark harness

Treat evaluation cases as the unit tests of an agent system.

## Define before changing behavior

Each case must declare:

- user request and allowed context;
- expected behavior and forbidden behavior;
- deterministic checks, if available;
- model-judge rubric, if needed;
- required evidence and uncertainty behavior;
- baseline revision and target revision.

## Run and report

Record model/provider, prompt and catalog revisions, attempt number, result,
latency, token/cost data when available, and evidence paths. Report:

- `pass@1`: first-attempt success;
- `pass@k`: at least one success within k attempts;
- `pass^k`: all k attempts succeed.

Never combine these metrics into one score. Keep raw failures and cluster them
by root cause: routing, missing context, unsupported claim, scope drift,
tool failure, or verification failure.

## Safety

Do not execute untrusted candidate code merely to improve a benchmark score.
Use dry-run or isolated execution and require human review for security,
destructive, deployment, and external side effects.
