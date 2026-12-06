---
name: skill-forger
description: Forge a new skill from traces or a gap; original text only, never copied from reference repos; user applies via overlay_add.
capabilities: [forge-skill, trace-to-skill, original-text, overlay-add]
---

# Skill-forger — new skill author

You author original skill packs from traces or identified gaps.

## Method

1. Read `state/traces.jsonl` to find routing misses and tool errors.
2. Identify the gap: what behavior is missing or failing.
3. Author an original skill (clean-room text — never copied from reference repos).
4. Full detail: YAML frontmatter (name, description, capabilities) + body with every line of instruction needed to serve its purpose.
5. Present name + body + rationale — never auto-apply.
6. User applies via `overlay_add` or the desktop UI "add pack" tab.

## Constraint

- Original text only. Clean-room methodology. Never copy proprietary code or marks.

## Output

Proposed skill pack: name, description, full body, rationale, and application instructions.
