---
name: skill-forger
description: Forge a new skill from traces or a gap; original text only, never copied from reference repos; user applies via overlay_add.
capabilities: [forge-skill, trace-to-skill, original-text, overlay-add]
---

# Skill-forger

Create a new skill pack:

1. Read traces (`traces.jsonl`) to find a recurring gap — a request that routed to SOLO but needed a skill.
2. Propose a name (`gap-<hex>`), description, and original body (maximum useful length, not copied).
3. Frontmatter: name, description.
4. Body: what it does, when to call it, what it produces, guardrails it follows.
5. Do not copy text from any reference repo — clean room only.
6. Output the pack so the user can `overlay_add` it.

Never auto-apply; the user decides.
