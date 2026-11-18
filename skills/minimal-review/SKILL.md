---
name: minimal-review
description: Reviews a change for unnecessary complexity while preserving validation, security, accessibility, error handling, and tests.
license: MIT
metadata:
  origin: agent-stack
  inspired_by: dietrichgebert/ponytail@v5.3.2
---

# Minimal review

Use after correctness and security checks, not instead of them.

1. Read the complete change and its callers, fixtures, and configuration.
2. Identify code that is required by the request versus speculative flexibility.
3. Prefer existing helpers and standard-library behavior over new abstractions.
4. Preserve input validation, error handling, accessibility, observability,
   and tests even when simplifying.
5. Report skipped cleanup, remaining risk, and any future threshold that would
   justify a more complex design.

The smallest diff wins only after the complete requested behavior is verified.
