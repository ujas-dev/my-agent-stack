---
name: route-and-plan
description: Call the MCP router before acting. Load only named packs. For any non-trivial request, call route_user_query or auto_orchestrate with the user's full text. Do not skip words. Do not invent skill or agent names. After the plan, load get_pack only for selected names.
---

# Route-and-plan

The first tool call for every non-trivial request:

1. Call `route_user_query` with the user's **full text** — never trim, summarize, or drop clauses.
2. Read the returned mode (`SOLO`/`FIX`/`VERIFY`/`PIPELINE`), workflow, and suggested packs.
3. Call `auto_orchestrate` to get agents + required_skills + suggested pack list.
4. Load only the selected packs via `get_pack(kind, name)` — do not invent pack or agent names.
5. Execute through the orchestrator's plan; stop at approval gates.

If the request is trivial (a fact, a yes/no), answer directly. Otherwise route first.
