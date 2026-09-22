---
name: spec-driven-workflow
description: Use at the START of any non-trivial feature - turns the request into constitution/spec/plan/tasks (spec-kit style) before any implementation begins
---

# Spec-Driven Workflow

Source pattern: github/spec-kit (see repos/spec-kit/templates). Use its CLI for
full fidelity; this skill is the portable fallback for tools without it.

## Overview

Hallucination is almost always scope confusion. Locking an APPROVED spec before
implementation removes the ambiguity the model would otherwise invent answers for.

## Stages (gate each one)

1. **Constitution** (once per project) - immutable principles, e.g.:
   "smallest viable diff", "no new deps without approval", "tests are the contract".
2. **Specify** WHAT and WHY only - user stories, acceptance criteria, out-of-scope
   list. No tech choices yet. USER APPROVES.
3. **Clarify** - resolve every ambiguity before planning. Mark unknowns as
   `[NEEDS CLARIFICATION]` in the spec and ask the user; never guess.
   (Mirrors upstream `clarify`.) USER APPROVES the resolutions.
4. **Plan** HOW - architecture, data flow, chosen files/modules, risks.
   Research phase mandatory first (deep-research / codebase-onboarding).
   Run the quality checklist (upstream `checklist`: requirements coverage,
   acceptance criteria testability) and cross-artifact `analyze` pass.
   USER APPROVES.
5. **Tasks** - numbered checklist where each item is independently verifiable and
   small enough for one subagent session. Each maps to a test that proves it done.
   USER APPROVES.
6. **Implement** - hand each task to a subagent (orchestrator-protocol) with TDD.

## Rules

- Never skip from stage 1 straight to code. If the user asks to "just do it",
  produce a 5-line inline spec and get a yes.
- Anything not in the approved spec is out of scope until the spec changes.
- Spec changes go through stage 2 again, even mid-implementation.

## File layout (inside the target project)

```
specs/
  <feature>/
    constitution.md   # optional project-level
    spec.md           # approved WHAT
    plan.md           # approved HOW
    tasks.md          # approved checklist driving dispatch
```
