---
name: self-improvement
description: Use when no existing skill/agent covers a need or one keeps failing - research open-source skills and agents, download them, and distill improved unique versions into this library
---

# Self-Improvement

## Overview

The library grows by absorbing the best of what exists and improving on it.
Never copy blindly - distill, localize, upgrade, credit.

**Core principle:** every external pattern becomes a better local version, proven
on a real task before promotion.

## Trigger conditions

- A task needs a capability no pack in skills/ covers
- The same gate/domain failed 3+ times with existing packs
- The user asks for a new capability explicitly

## Protocol

1. **RESEARCH** - search GitHub / registries / docs for candidate skills, agents,
   prompts (query by capability keywords + "SKILL.md", "agent", topic). Collect
   3-5 candidates minimum before judging.
2. **EVALUATE** - score each: fit to need, maintenance recency, community proof,
   license (MIT/Apache/BSD -> OK; copyleft/restricted -> flag to user), portability.
3. **ACQUIRE** - download raw sources into `skills/.staging/<candidate>/`
   (never install directly). Record source URL + commit/ref.
4. **DISTILL** - extract the core procedure; strip tool-specific bindings;
   merge strengths of multiple candidates; add what they lack (gates, ledger,
   minimal-diff constraints). Result must be BETTER than any single source.
5. **VERIFY** - dry-run the new pack on the real triggering task. It must beat
   the status quo (or the task that previously failed) before promotion.
6. **PROMOTE** - move to `skills/<new-name>/` with a provenance header:
   `Sources: <url@ref>, <url@ref> | Distilled: <date>` ; append an entry to
   stack.json. Never overwrite an existing pack without bumping its version note.

## Anti-patterns

- Installing a downloaded pack as-is (no distillation, no verification)
- Silently discarding licenses or attribution
- Growing the library without dedupe check (two packs, same job)
- Promoting unverified packs because they look impressive
