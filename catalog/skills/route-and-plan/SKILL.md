---
name: route-and-plan
description: Call the MCP router before acting. Load only named packs.
---

For any non-trivial request, call route_user_query or auto_orchestrate with the user's full text. Do not skip words. Do not invent skill or agent names. After the plan, load get_pack only for selected names.
