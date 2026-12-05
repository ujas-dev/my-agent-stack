---
description: Route the raw user query and print the plan.
---

# plan — Route the raw user query and print the plan

Turn a user request into an executable plan without writing code.

**What it does**
- Calls `auto_orchestrate` with the user's full message (never trimmed)
- Reads mode (SOLO / FIX / VERIFY / PIPELINE), workflow, and suggested packs
- Loads only selected packs via `get_pack(kind, name)` — never invents names
- Prints: mode, agents, required skills, pack list, and the ordered step plan
- Stops at approval gates — does not implement until the user says yes

**CLI**
- `agent-stack plan "<user request>"` — plan a request
- `agent-stack route "<user request>"` — alias for routing only

**Rules**
- Route first, implement second — never skip routing for non-trivial requests
- Do not drop clauses from the user's message
- If trivial (a fact, yes/no), answer directly without a plan

Output: the plan — mode, agents, skills, packs, steps — ready for approval.
