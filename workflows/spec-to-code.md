---
description: Full spec-driven pipeline - specify, plan, sequential subagent dispatch, gate, review
---

Execute the canonical pipeline definition:

`<stack>/workflows/pipelines/spec-to-code.yaml`

(Windows: `D:\Ujas\workspace\agent-stack\workflows\pipelines\spec-to-code.yaml`
· WSL: `/mnt/d/Ujas/workspace/agent-stack/workflows/pipelines/spec-to-code.yaml`)

You are the `entry_agent` (orchestrator). Follow every step in order — one
Task() call at a time to the named agent, loading its listed skills,
stopping at each user-approval gate. Enforce constraints, MAX_ATTEMPTS,
rate-limit and interruption policies defined in the YAML.

$feature_description
