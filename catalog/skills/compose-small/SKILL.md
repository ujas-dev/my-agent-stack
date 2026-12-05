---
name: compose-small
description: Keep packs short and composable. Prefer editing a line to appending a story. New overlay packs should stay under 80 lines unless a tool genuinely requires more; the name must describe behavior.
---

# Compose-small

Every agent, skill, command, workflow, and rule is a small, single-purpose pack:

- **One job per pack.** A skill does one thing (e.g. `tdd-loop`, `minimal-diff`, `token-budget`). A command does one CLI verb. A workflow is one ordered step list.
- **Composable.** Packs are combined by the orchestrator, not merged into mega-packs. `route-and-plan` + `tdd-loop` + `verify-before-done` = a safe implement step.
- **Under 80 lines.** New overlay packs should fit in under 80 lines unless the underlying tool genuinely needs more. If a pack grows beyond that, split it into two named packs.
- **Name = behavior.** The filename and `name:` frontmatter must describe what it does, not what it's "for" vaguely (`route-and-plan`, not `planner-helper`).
- **Original text.** Clean room — never copy from a reference repo. Write it yourself.

This keeps the catalog tiny, auditable, and easy for a user to extend via `overlay_add`.
