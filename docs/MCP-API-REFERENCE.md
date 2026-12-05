# MCP API Reference — agent-stack 1.3.0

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
| `auto_orchestrate_execute` | `query`, `max_skills` (15), `max_agents` (8), `max_chars` (200000), `agents?`, `skills?`, `rules?`, `workflow?` | plan + full skill/agent/workflow/rule/guardrail bodies + `ready_to_use_prompt`, guaranteed ≤ `bundle_budget` |

Modes: `SOLO` (answer directly), `FIX` → `fix-defect`, `VERIFY` →
`verify-loop`, `PIPELINE` → `spec-to-code`. Triage keywords: fix/bug/error
→ FIX; review/verify/audit → VERIFY; build/implement/add/refactor/create →
PIPELINE; >200 chars → PIPELINE.

`auto_orchestrate_execute` composes from the planner by default, but `agents`,
`skills`, `rules` and `workflow` force entries in, and `max_chars` (clamped to
5000–1000000) caps the finished bundle. When the bundle would exceed the budget
the server drops rule bodies first and reports `rules_omitted`, so the response
is always safe to paste into a model.

## Triage and search

| Tool | Args | Returns |
|---|---|---|
| `triage_query` | `query` | mode, `confidence`, `matched_keywords`, `agent_candidates`, `unknown_references`, `next_action` |
| `search_catalog` | `query`, `kind?` (`agent`/`skill`/`command`/`rule`/`workflow`), `limit` (20) | `results[]` with `kind`, `name`, `score`, `description`, `path` |
| `catalog_audit` | — | `status` (`ok`/`warn`/`fail`), `counts`, `stack_json_counts`, `findings[]`, `probes` |

## Catalog reads (94 agents / 464 skills / 145 commands / 128 rules / 5 workflows)

`list_agents` / `get_agent{name}`, `list_skills{query?}` /
`get_skill{name}`, `list_commands` / `get_command{name}`,
`list_rules` / `get_rule{name}`, `list_workflows` / `get_workflow{name}`.

## Grounding and scope contract

The server can validate structured submissions, not arbitrary prose that a
client chooses not to submit. A compliant client should use this sequence:

```text
grounding_start
  -> grounding_register_evidence (one or more)
  -> grounding_submit (claims + scope_items)
```

`grounding_start` stores the exact request and declared deliverables.
`grounding_register_evidence` issues session-bound evidence IDs and hashes
repository evidence captured inside the project root.
`grounding_submit` accepts only four claim types:

- `observed` — requires evidence IDs;
- `inferred` — requires evidence IDs and an inference explanation;
- `recommended` — a proposal, not an existing fact;
- `unknown` — requires a reason.

The response includes a `PASS` or `REVISE` receipt. A receipt validates the
submitted structured claims and scope items; it does not prove that free-form
prose contains no omitted claims.

## Benchmark accounting

Use:

```text
benchmark_register
  -> benchmark_record_case (repeat per case/attempt)
  -> benchmark_report
```

`benchmark_report` keeps these metrics separate:

- `pass_at_1` — first attempt succeeds;
- `pass_at_k` — at least one attempt succeeds;
- `pass_pow_k` — all recorded repeated attempts succeed.

Benchmark cases require model, provider, catalog revision, result, and grader
receipts for promotion. Missing or self-reported-only evidence holds promotion.

`grounding_release{session_id}` is the trusted-client publication gate. It
returns the submitted answer only when the latest receipt is `PASS`; a
compliant client must not display raw model output instead.
`get_skill` reads `skills/<name>/SKILL.md`; names equal folder names.

## Resources and prompts

The same catalog is exposed as MCP resources (templates are readable without a
tool call, and are listed by `resources/templates/list`):

| URI template | Reads |
|---|---|
| `agent://{name}` | `agents/<name>.md` |
| `skill://{name}` | `skills/<name>/SKILL.md` |
| `command://{name}` | `commands/<name>.md` |
| `rule://{name}` | a rule file, including `upstream/` paths |
| `workflow://{name}` | `workflows/pipelines/<name>.yaml` |
| `guardrails://charter` | `guardrails/GUARDRAILS.md` |

`initialize` returns server `instructions` (the mandatory routing contract) on
both the stdio and HTTP transports, and `prompts/get{name:"master-protocol"}`
returns the boot sequence.

## Security

`get_guardrails{}` — the binding cybersecurity charter
(`guardrails/GUARDRAILS.md`): secrets, input validation, destructive-action
confirmation, dependency hygiene, merge gate, incident behavior. Required
before final answers touching auth/input/files/network/crypto.

`guardrail_check{action, touches?}` — maps a described action to the charter
sections it triggers. `touches` may be inferred from the action text
(`secrets`, `auth`, `input`, `file`, `network`, `crypto`, `dependency`,
`destructive`) or passed explicitly. Returns `touches`,
`requires_explicit_user_confirmation`, and `applicable[]` where every entry
carries a `guardrails/GUARDRAILS.md#<section>` citation.

## Self-improvement loop

`loop_capture{loop_id, step_id, outcome}` appends to
`/tmp/.agent/learnings.jsonl` (container tmpfs, cleared on restart; set
`AGENT_STACK_PROTOCOL_DIR` to persist) and records the step's terminal state.

`loop_advance{loop_id, step_id, status, agent?, skill?, error?}` is the explicit
state machine: `pending` → `in_progress` → `success` | `failed`. A first
`failed` moves the step to `retry_wait`; a second failure blocks the plan and
sets `plan_status: "blocked"`. Unknown step ids and unknown loop ids return
`isError`.

`loop_execute{loop_id}` expands steps into per-step `tool_calls` + `capture` +
`on_fail` policy, preserves progress already recorded, and is safe to re-run.
`loop_status{loop_id?}` returns plan + succeeded/failed counts for one loop, or
a summary of every loop when `loop_id` is omitted.

## Meta

`stack_overview{}` — version, `catalog_revision`, `catalog_state`
(`ready`/`building`), counts, transport, front door, boot path.
`health_check{}` — version, uptime, memory, CPU, node runtime, counts,
`catalog_revision`, `tools`.
`refresh_catalog{}` — rebuilds the in-memory index after editing the catalog on
disk; returns the new `catalog_revision`, counts, and `rebuild_ms`.
`query_stats{}` — `events`, `by_tool`, `by_status`, `errors`, `top_tools`, read
from `queries.jsonl` (`available: false` when the log is unreadable).

## Tool annotations

Every tool carries MCP annotations so clients can reason about side effects
before calling:

| Hint | Tools |
|---|---|
| `readOnlyHint: true`, `idempotentHint: true` | all `list_*`, `get_*`, `search_catalog`, `catalog_audit`, `guardrail_check`, `triage_query`, `auto_orchestrate`, `stack_overview`, `health_check`, `query_stats` |
| `readOnlyHint: false`, `idempotentHint: false` | `grounding_*`, `benchmark_*`, `loop_*`, `auto_orchestrate_execute`, `refresh_catalog` |

## Prompts

| Prompt | Args | Purpose |
|---|---|---|
| `master-protocol` | — | The boot sequence (route, load, ground, verify) |
| `security-review` | `action?` | Charter + clause selection + merge gate for a described change |
| `benchmark-run` | — | Register, record, and report a benchmark run |

`resources/list` enumerates `guardrails://charter` and every
`workflow://<name>`. Agent, skill, command and rule resources are addressable
but intentionally not enumerated (464 names would burn client context on every
connect).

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
