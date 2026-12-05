---
name: specialist-handoff
description: Orchestrator keeps context lean. Hand file-disjoint work to named agents, cap 5. Sequential default. Parallel only when files do not overlap. Each handoff states role, files, and done test.
---

# Specialist-handoff

When work splits across agents:

- **Role** — which named agent (implementer, reviewer, verifier, debugger, designer, researcher, writer, skill-forger, ...).
- **Files** — exact files the agent touches; no agent touches another's files unless file-disjoint.
- **Done test** — how the user knows this agent finished (test passed, file created, report written).
- **Sequential default** — agents run one after another. Parallel only when file sets are disjoint.
- **Cap 5** — never more than 5 concurrent agents.
- **Context lean** — each agent gets only the files and task it needs, not the whole conversation.

Output: a handoff list the orchestrator executes step by step.
