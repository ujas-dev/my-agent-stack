---
name: auto-orchestrate
description: "Force-route any user message to the agent-stack MCP `auto_orchestrate` tool. Use this when the user types `auto_orchestrate` on a new line, `/auto_orchestrate <text>`, `/ao <text>`, or `/route <text>`. The first line of the user message is the tool name; everything after it is the query argument."
version: 1.0.0
---

# /auto-orchestrate

When the user invokes this skill, your **only** job is to call the
`auto_orchestrate` MCP tool. Do not respond conversationally. Do not
call `get_skill`, `list_skills`, or any read tool first. Do not load
guardrails. The tool itself does all of that.

## When to use

The user typed one of:

- `auto_orchestrate` followed by a newline and a query
- `/auto_orchestrate <query>`
- `/ao <query>`
- `/route <query>`
- `<query>` preceded by a line that says `auto_orchestrate`

## What to do

1. Take the **entire user message** (excluding the trigger line).
2. Call the MCP tool named exactly `auto_orchestrate` with the single
   argument `query = <that text>`.
3. Return the tool's output to the user, formatted as a plan with the
   `mode`, `workflow`, `agents`, `required_skills`, and `next_actions`
   sections clearly visible.

## Example

User types:
```
auto_orchestrate
Refactor this Python module and add unit tests for the new edge cases
```

You call:
```
auto_orchestrate({ query: "Refactor this Python module and add unit tests for the new edge cases" })
```

## Anti-patterns (do NOT do these)

- Do NOT call `list_skills` first to "see what is available".
- Do NOT call `get_skill` for `auto-orchestrate` or any related skill.
- Do NOT try to reason about the request yourself before calling the tool.
- Do NOT call `triage_query` - that is a different tool with a different job.

The whole point of this skill is to bypass your own temptation to
"think" first. The orchestrator does the thinking.