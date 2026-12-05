---
description: Run verification gates and report.
---

# verify — Run verification gates and report

Prove the install is healthy before claiming anything is done.

**What it does**
- Runs `node test.mjs` — reports exit code and output tail
- `GET /health` on the running server → `{status: ok}`
- `GET /metrics` → RSS MiB, uptime, pack counts, tool count
- Lists every pack (agents, skills, commands, workflows, rules) with counts
- Reports disk size of the tracked tree (du -sh)

**CLI**
- `agent-stack verify` — full verification pass
- `agent-stack verify --port=9999` — probe a specific server port
- `agent-stack doctor` — deeper system check (ports, wrapper, locator, health)

**Rules**
- Never claim "tests pass" or "CI green" without running the command
- Include command + exit code + short output tail in the report
- If any gate fails, the task is not done — report the failure and stop

Output: a verification report with every gate pass/fail and real evidence.
