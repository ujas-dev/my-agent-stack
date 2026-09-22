# Specification-Driven Development (SDD)

> Source: https://github.com/github/spec-kit/blob/main/spec-driven.md
> (github/spec-kit). Curated extract re-verified against upstream HEAD
> 2026-09-22 — core methodology unchanged (constitution → specify →
> clarify → plan → tasks → implement). Upstream's recent movement is CLI
> command reorganization (bundle/integration/preset) plus checklist/analyze
> passes, all reflected in `skills/spec-driven-workflow`. Key operative extracts:
> specs are the source of truth; `[NEEDS CLARIFICATION]` markers instead of
> guessing; test-first file ordering; simplicity/anti-abstraction gates;
> no speculative features.

## The Power Inversion

For decades, code has been king. Specifications served code—they were the scaffolding we built and then discarded once the "real work" of coding began. We wrote PRDs to guide development, created design docs to inform implementation, drew diagrams to visualize architecture. But these were always subordinate to the code itself. Code was truth.

Spec-Driven Development (SDD) inverts this power structure. Specifications don't serve code—code serves specifications. The Product Requirements Document (PRD) isn't a guide for implementation; it's the source that generates implementation. Technical plans aren't documents that inform coding; they're precise definitions that produce code.

SDD eliminates the spec-implementation gap by making specifications and their concrete implementation plans born from the specification executable. When specifications and implementation plans generate code, there is no gap—only transformation.

In this new world, maintaining software means evolving specifications. The intent of the development team is expressed in natural language ("**intent-driven development**"). Debugging means fixing specifications and their implementation plans that generate incorrect code. Refactoring means restructuring for clarity.

## The SDD Workflow in Practice

The workflow begins with an idea—often vague and incomplete. Through iterative dialogue with AI, this idea becomes a comprehensive PRD. The AI asks clarifying questions, identifies edge cases, and helps define precise acceptance criteria.

Throughout the specification process, research agents gather critical context: library compatibility, performance benchmarks, security implications, organizational constraints.

From the PRD, AI generates implementation plans that map requirements to technical decisions. Every technology choice has documented rationale. Consistency validation continuously improves quality—AI analyzes specifications for ambiguity, contradictions, and gaps as an ongoing refinement, not a one-time gate.

Code generation begins as soon as specifications and plans are stable enough—not necessarily "complete." Domain concepts become data models. User stories become API endpoints. Acceptance scenarios become tests. Test scenarios aren't written after code; they're part of the specification that generates both.

Production metrics and incidents update specifications for the next regeneration. Performance bottlenecks become new non-functional requirements. Security vulnerabilities become constraints on all future generations.

## Why SDD Matters Now

1. **AI capability threshold**: natural language specifications can reliably generate working code.
2. **Complexity growth**: systematic alignment through specification-driven generation.
3. **Accelerating change**: pivots become systematic regenerations rather than manual rewrites.

## Core Principles

- **Specifications as the Lingua Franca**: the specification is the primary artifact; maintaining software means evolving specifications.
- **Executable Specifications**: precise, complete, unambiguous enough to generate working systems.
- **Continuous Refinement**: consistency validation is ongoing.
- **Research-Driven Context**: research agents investigate options, implications, constraints throughout.
- **Bidirectional Feedback**: production reality informs specification evolution.
- **Branching for Exploration**: generate multiple implementations from one specification to compare optimization targets.

## Streamlining SDD with Commands

### `/speckit.specify` — idea → structured specification
Automatic feature numbering; semantic branch creation; template-based generation; `specs/[branch-name]/` structure.

### `/speckit.plan` — specification → implementation plan
Specification analysis; constitutional compliance checks; technical translation; data models, API contracts, test scenarios; quickstart validation guide.

### `/speckit.tasks` — plan → executable task list
Derives tasks from contracts/entities/scenarios; marks independent tasks `[P]` with safe parallel groups; writes `tasks.md`.

### Template-Driven Quality: constraining LLMs for better outcomes

1. **Preventing premature implementation details** — focus on WHAT/WHY, avoid HOW.
2. **Forcing explicit uncertainty markers** — `[NEEDS CLARIFICATION: question]` instead of guessing.
3. **Structured checklists** — requirement completeness as unit tests for the spec.
4. **Constitutional gates** — Simplicity Gate, Anti-Abstraction Gate force justification of complexity ("Phase -1" pre-implementation gates).
5. **Hierarchical detail management** — high-level plan readable; details extracted to separate files.
6. **Test-first ordering** — contracts → contract tests → integration → e2e → unit → source files that make them pass.
7. **Preventing speculative features** — every feature traces to a concrete user story.

The compound effect: complete, unambiguous, testable, maintainable, implementable specifications.

## The Constitutional Foundation

A constitution (`memory/constitution.md`) acts as architectural DNA — immutable principles governing how specifications become code:

- **Article I — Library-First**: every feature begins as a standalone library.
- **Article II — CLI Interface Mandate**: text in/stdout out, JSON support; observability over opacity.
- **Article III — Test-First Imperative**: NON-NEGOTIABLE TDD; no implementation before validated failing tests (Red phase).
- **Articles IV–VI — Project-Defined Governance**: each project encodes its own non-negotiable standards.
- **Articles VII & VIII — Simplicity / Anti-Abstraction**: ≤3 initial projects; use frameworks directly rather than wrapping.
- **Article IX — Integration-First Testing**: real databases over mocks; actual service instances over stubs; contract tests mandatory before implementation.

Enforcement happens through template gates the LLM cannot skip without documenting justified exceptions in Complexity Tracking.

## Beyond Rules: A Development Philosophy

- Observability over opacity · Simplicity over cleverness · Integration over isolation · Modularity over monoliths.

The constitution transforms AI from a code generator into an architectural partner that respects and reinforces system design.
