---
description: List, add, enable, or disable overlay packs.
---

# packs — List, add, enable, or disable overlay packs

Manage the agent-stack catalog: agents, skills, commands, workflows, rules.

**What it does**
- `list_packs` — show every pack by kind with name, description, source (core or overlay)
- `overlay_add(kind, name, body)` — write a new pack into the overlay dir
- `pack_enable(name)` / `pack_disable(name)` — toggle packs for the running process
- Reports pack counts, overlay location, and which packs are disabled

**CLI**
- `agent-stack packs list` — list all packs
- `agent-stack packs list --kind=skill` — list only skills
- `agent-stack packs enable <name>` — enable a pack
- `agent-stack packs disable <name>` — disable a pack

**Server surface**
- `GET /catalog` — full catalog JSON
- `POST /ui/pack` — enable/disable a pack from the desktop UI

**Rules**
- Overlay wins on name clash; uninstall keeps overlay unless `--purge`
- Disabled state is in-memory; set `DISABLED_PACKS` env var to persist

Output: pack lists, toggle results, and overlay status.
