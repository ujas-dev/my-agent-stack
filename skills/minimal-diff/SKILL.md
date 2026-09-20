---
name: minimal-diff
description: Use before writing ANY code - enforces the smallest change that satisfies the approved spec, banning speculative abstractions and rewrites
---

# Minimal Diff Mandate

## Overview

Write the smallest possible change that makes the approved spec true. Nothing else.

**Core principle:** every line you write is a liability. The best diff is the one
you don't need. 3 correct lines beat 1000 impressive ones.

## Hard rules

1. Reuse first. Search the codebase for an existing utility/pattern BEFORE writing
   new code (`codebase-onboarding` skill runs first).
2. Touch only allow-listed files. Any other edit requires explicit user approval.
3. No speculative abstractions. No "we might need later" parameters, interfaces,
   or config options. If the spec doesn't name it, it doesn't exist.
4. No drive-by refactoring. If nearby code is ugly but works, leave it. Note it,
   don't fix it.
5. No new dependencies unless the spec names them AND no stdlib/existing-dep path
   exists.
6. Prefer deletion over addition when both satisfy the spec.
7. Match existing style exactly - naming, error handling, formatting of neighbors.

## Size sanity check (before reporting done)

- Did I add any function/class nobody asked for? Remove it.
- Could this diff be 50% smaller and still pass the same tests? Then make it so.
- Would a reviewer ask "why is this here?" about any hunk? Delete or justify.

## Reporting format

Always report `lines added / lines removed / files touched` alongside the task.
A disproportionate ratio vs. the task description is a red flag for the reviewer.
