---
name: user-overlay
description: Add local agents, skills, commands, rules, workflows without editing core. Write under the overlay directory (see overlay_add). Overlay wins on name clash. Disable with pack_disable. Uninstall does not delete overlay unless asked.
---

# User-overlay

Extend agent-stack without touching core:

- **Overlay dir:** `<install-home>/overlay` (set by `OVERLAY_DIR` env at install).
- **Structure:** `overlay/skills/<name>/SKILL.md`, `overlay/agents/<name>.md`, `overlay/commands/<name>.md`, `overlay/rules/<name>.md`, `overlay/workflows/<name>.yaml`.
- **Overlay wins:** on name clash, the overlay pack shadows the core pack.
- **Add:** `overlay_add(kind, name, body)` writes the pack; `pack_enable`/`pack_disable` toggles it.
- **Persist across uninstall:** uninstall keeps overlay unless `--keep-overlay` is NOT passed (it moves overlay to a keep folder); reinstall doesn't overwrite it.

This is how a user ships their own packs without forking agent-stack.
