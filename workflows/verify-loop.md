---
description: Adversarial verification pass over uncommitted changes
---

Execute the canonical pipeline definition:

`<stack>/workflows/pipelines/verify-loop.yaml`

(Windows: `D:\Ujas\workspace\agent-stack\workflows\pipelines\verify-loop.yaml`
· WSL: `/mnt/d/Ujas/workspace/agent-stack/workflows/pipelines/verify-loop.yaml`)

You are the `entry_agent` (orchestrator). Follow every step in order — run the
gates yourself, then one Task() call to reviewer with its listed skills, then
enforce the guardrails checklist. A failed gate follows the YAML's
`on_gate_fail` policy.

Focus: ${focus:-all uncommitted changes}
