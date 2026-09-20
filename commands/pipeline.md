---
description: Execute a canonical pipeline YAML step-by-step by calling named agents sequentially. Usage /pipeline <spec-to-code|verify-loop|fix-defect> [input]
---

Pipeline: $1 — read and execute
`D:\Ujas\workspace\agent-stack\workflows\pipelines\$1.yaml`
(WSL path: `/mnt/d/Ujas/workspace/agent-stack/workflows/pipelines/$1.yaml`).
Remaining arguments ($2 onward) fill the pipeline's `inputs`.

You are acting AS the pipeline's `entry_agent`. For each `steps[]` entry IN ORDER:

1. If `agent` equals your own name, perform the step directly. Otherwise make
   ONE Task() call to that exact agent name and WAIT for its result before the
   next step. Announce "Step <id> -> <agent>".
2. Load/require the listed `skills` in that call; pass every listed `input`
   artifact path verbatim; enforce `constraints`, `MAX_ATTEMPTS`, and
   `on_rate_limit` / `on_interrupt` policies from the YAML.
3. After each step with a `gate`: verify it explicitly and STOP for user
   approval where the gate says so. A failed gate follows `on_gate_fail`.
4. Substitute `{slug}` / `{...}` placeholders from inputs before use.

Finish with the pipeline's final report format (step table: id | agent |
verdict | evidence) plus fleet events if any child was throttled or resumed.
If `$1` does not match a YAML file under that folder, list available pipelines
and stop.
