# Architecture — agent-stack 1.3.0

```mermaid
flowchart LR
    User((User)) --> Client
    subgraph Clients["12 MCP-capable clients"]
        Client[Kilo Code ext<br/>Kilo tool<br/>Copilot<br/>openCode<br/>Antigravity-2<br/>Claude Code<br/>Continue<br/>Cursor<br/>Windsurf<br/>Codex CLI<br/>Hermes]
    end
    Clients -- "HTTP POST /mcp (JSON-RPC 2.0, SSE)" --> MCP[agent-stack-mcp:1.3.0<br/>localhost:666<br/>node:20-slim, user agentstack<br/>read-only rootfs, 1 CPU / 512 MB]
    MCP --> Core[agents/ 91<br/>skills/ 328<br/>commands/ 128<br/>workflows/ 5 pipelines<br/>rules/ 2 + 126 upstream<br/>guardrails/ charter]
```

## Server (`mcp/mcp-server.js`)

- One `McpServer` class, two transports: **HTTP** (fresh server +
  `StreamableHTTPServerTransport` per request — stateless, always current)
  and **stdio** (single server, same handlers).
- Every catalog tool reads live from disk (`agents/`, `skills/`,
  `commands/`, `rules/`, `workflows/`, `guardrails/`) — content edits take
  effect without restart; only server-code changes need a rebuild.
- `STACK_MAP` keyword router expands stack mentions (python, react, rust…)
  into skill/agent sets; every referenced name is validated against the live
  catalog (zero dangling refs).
- Structured logging via `mcp/query-logger.js` → stdout (`docker logs`) +
  `/var/log/agent-stack/queries.jsonl` (named volume, 7-day retention).

## Container (`mcp/docker/`)

- `Dockerfile`: `node:20-slim` + `tini`, non-root `agentstack`, `npm ci
  --omit=dev` from locked `package-lock.json`, read-only rootfs, tmpfs
  `/tmp` + `/home/agentstack`, `HEALTHCHECK` on `/health`.
- `docker-compose.yml`: port 666, `agent-stack-logs` volume, json-file log
  rotation (50 MB × 5), CPU/memory/pids limits, `no-new-privileges`.
- Host worktree stays dependency-free (`node_modules` lives only in the
  image; `.dockerignore` + `.gitignore` enforce it).

## Clients

Dumb shells around the HTTP transport. Registration is data-driven:
`mcp/configs/unified.json` → `mcp/install.mjs` writes all 12 client
configs. Adding a client = one entry under `clients`; adding a tool = one
`server.tool(...)` + container rebuild.

## Request flow

`route_user_query` → `auto_orchestrate[_execute|_loop]` → `get_*` bodies +
`get_guardrails` → model executes workflow phases → `loop_capture` ledger →
`verify-loop` gates → done. See `workflows/pipelines/`.
