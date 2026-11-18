# Improvement roadmap

## Completed in the current slice

- Evidence-backed structured claim submission.
- Scope-aware `PASS` / `REVISE` grounding receipts.
- Trusted-client `grounding_release` gate that returns an answer only after a
  passing submission.
- Benchmark registration, case recording, and separate reliability metrics.
- Ponytail-inspired minimal-complete checks in the main workflows.
- Benchmark fixtures for grounding, scope, and repeatability.

## Next highest-value improvements

### 1. Trusted client gateway

Make each supported client use `grounding_release` rather than displaying raw
model text. This is the largest remaining enforcement gap.

### 2. Automatic catalog revisions

Hash the relevant agent, skill, rule, workflow, and guardrail files and attach
the revision to every session, evidence record, and benchmark case.

### 3. Real benchmark runner

Add a dry-run runner that executes declared cases against configured providers,
records raw outputs, applies deterministic graders, and never hides failures.
Keep provider credentials outside the repository.

### 4. Model-assisted semantic grading

Add an optional judge for entailment, answer completeness, and scope adherence,
but label its result `model_judged_pass`; never mix it with deterministic proof.

### 5. Failure analytics

Aggregate failures by routing, missing context, unsupported claim, scope drift,
tool error, verification failure, and model/provider. Improve the weakest
category rather than optimizing a single aggregate score.

### 6. Provenance and dependency audit

Add per-skill source, license, revision, and copied/adapted metadata. Reject
duplicate names and missing attribution during catalog validation.

### 7. Security hardening

Add authentication or loopback-only binding for HTTP deployments. The current
server intentionally disables OAuth and must not be exposed to an untrusted
network.

## Non-goals

- Claiming zero hallucinations is possible for arbitrary models.
- Claiming a benchmark score is universally meaningful across providers.
- Importing every upstream runtime, hook, plugin, gateway, or scheduler.
