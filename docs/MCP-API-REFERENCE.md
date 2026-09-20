# MCP API Reference — agent-stack 1.1.1

Endpoint: `POST http://localhost:666/mcp` (JSON-RPC 2.0).
Headers: `Content-Type: application/json`,
`Accept: application/json, text/event-stream` (responses are SSE-wrapped:
parse the `data:` line). `POST /` works as an alias of `/mcp`.
`GET /health` returns `{status, version, transport, port}`.
`server/discover` returns identity + live counts without SSE wrapping.

## Front door (call FIRST)

| Tool | Args | Returns |
|---|---|---|
| `route_user_query` | `query` | `SOLO` greeting reply, or `PIPELINE` directive to call `auto_orchestrate` |
| `auto_orchestrate` | `query` | plan: `mode`, `workflow`, `agents`, `required_skills`, `suggested_skills`, `rules`, `guardrails`, `enriched_prompt` |
| `auto_orchestrate_loop` | `query` | plan + `loop_id` (`/tmp/.agent/loops/`), `max_attempts: 2`, `max_recovery_rounds: 5` |
| `auto_orchestrate_execute` | `query`, `max_skills` (15), `max_agents` (8) | plan + full skill/agent/workflow/rule/guardrail bodies + `ready_to_use_prompt` |

Modes: `SOLO` (answer directly), `FIX` → `fix-defect`, `VERIFY` →
`verify-loop`, `PIPELINE` → `spec-to-code`. Triage keywords: fix/bug/error
→ FIX; review/verify/audit → VERIFY; build/implement/add/refactor/create →
PIPELINE; >200 chars → PIPELINE.

## Triage

| Tool | Args | Returns |
|---|---|---|
| `triage_query` | `query` | mode-only plan (no agent/skill expansion) |

## Catalog reads (89 agents / 316 skills / 126 commands / 128 rules / 3 workflows)

`list_agents` / `get_agent{name}`, `list_skills{query?}` /
`get_skill{name}`, `list_commands` / `get_command{name}`,
`list_rules` / `get_rule{name}`, `list_workflows` / `get_workflow{name}`.
`get_skill` reads `skills/<name>/SKILL.md`; names equal folder names.

## Security

`get_guardrails{}` — the binding cybersecurity charter
(`guardrails/GUARDRAILS.md`): secrets, input validation, destructive-action
confirmation, dependency hygiene, merge gate, incident behavior. Required
before final answers touching auth/input/files/network/crypto.

## Self-improvement loop

`loop_capture{loop_id, step_id, outcome}` appends to
`/tmp/.agent/learnings.jsonl`; `loop_execute{loop_id}` expands steps into
per-step `tool_calls` + `capture` + `on_fail` policy;
`loop_status{loop_id}` returns plan + succeeded/failed counts.

## Meta

`stack_overview{}` — root, counts, transport, front door, boot path.
`health_check{}` — version, uptime, memory, CPU, node runtime, counts.

## Example

```bash
curl -sX POST http://localhost:666/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call",
       "params":{"name":"auto_orchestrate_execute",
                 "arguments":{"query":"add dark-mode toggle to the React app"}}}' \
  | grep '^data:' | sed 's/^data: //' | python3 -m json.tool
```
