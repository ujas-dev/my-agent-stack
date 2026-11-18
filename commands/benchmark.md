---
description: Define or run a reproducible benchmark for an agent, skill, workflow, or model change.
---

# Benchmark

Use `benchmark-engineer` and `benchmark-harness`.

Before changing behavior, define capability and regression cases, graders,
baseline revision, expected evidence, and failure policy. Report pass@1,
pass@k, pass^k, latency, cost when available, and failure clusters.

If the request is ambiguous, ask whether the benchmark is for routing accuracy,
answer grounding, task completion, reliability, cost, or latency before adding
cases.
