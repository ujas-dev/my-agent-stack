---
name: plugin-toggle
description: Enable or disable packs from config or UI without restarting the catalog files. Use pack_enable and pack_disable. Disabled names disappear from list_packs until re-enabled.
---

# Plugin-toggle

Turn packs on or off for the running process:

- `pack_disable(name)` — hides a pack (agent/skill/command/workflow/rule) from `list_packs` and `catalog` for this process. Stored in an in-memory disabled set; cleared on restart.
- `pack_enable(name)` — restores a disabled pack.
- **No restart needed.** The toggle takes effect immediately; `list_packs` reflects it at once.
- **UI surface.** The desktop UI's catalog tab lets the user enable/disable by name with one click.
- **Persistence.** Disabled state lives only in the running process. To make it durable across restarts, the user sets `DISABLED_PACKS` env var or edits overlay/core files.

Use this to slim the catalog for low-RAM environments or to turn off a pack that misroutes.
