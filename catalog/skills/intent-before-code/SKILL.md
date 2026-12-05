---
name: intent-before-code
description: Ask why before building. Small edits can stay in chat; new products or multi-file features get a written spec (goal, non-goals, acceptance) before any code. Call spec-to-tasks after the spec.
---

# Intent-before-code

Don't code until the intent is clear:

- **Small edit / one file?** Stay in chat. No spec needed.
- **New product, feature, or multi-file change?** Write intent first:
  - Goal (one sentence)
  - Non-goals (what this is NOT)
  - Acceptance (how the user will know it's done)
- Then call `spec-to-tasks` to turn intent into a plan.
- Only after the user approves the tasks does the implementer write code.

If the user's request is vague ("make it better"), ask why and what "better" means before touching a file.
