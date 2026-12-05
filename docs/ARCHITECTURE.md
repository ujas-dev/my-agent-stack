# Architecture — agent-stack 1.3.0

```mermaid
flowchart LR
    User((User)) --> Client
    subgraph Clients["MCP-capable clients"]
        Client[Kilo Code ext<br/>Kilo tool<br/>Copilot<br/>openCode<br/>Antigravity-2<br/>Claude Code<br/>Continue<br/>Cursor<br/>Windsurf<br/>Codex CLI<br/>Hermes]
    end
    Clients -- "HTTP POST /mcp (JSON-RPC 2.0, SSE)" --> MCP[native Node mcp-server.js<br/>127.0.0.1:666]
    MCP --> Core[agents/ 94<br/>skills/ 464<br/>commands/ 145<br/>workflows/ 5 pipelines<br/>rules/ 128<br/>guardrails/ charter]
```

## Native install

- `install.sh` chooses `$HOME/.agent-stack` or `--dir`; locator at
  `~/.config/agent-stack/install.json`.
- Supervisor: `mcp/supervisor.mjs` (PID + `/health`). CLI: `mcp/cli.mjs`.
- Uninstall is only `uninstall.sh` (complete removal of default or custom home).
- `mcp/docker/` is optional leftover, not on the install path.

## Server (`mcp/mcp-server.js`)

- One `McpServer` class, two transports: **HTTP**
  (`StreamableHTTPServerTransport` per session) and **stdio**.
- Catalog tools read live from disk. `STACK_MAP` expands stack keywords.
- Logging via `mcp/query-logger.js` to stdout and `LOG_DIR` (native) or
  `/var/log/agent-stack` (container fallback), 7-day retention.

## Clients

`mcp/configs/unified.json` → `mcp/install.mjs`. Stdio args use `<source>`
replaced with the locator source. Adding a client = one `clients` entry;
adding a tool = one `server.tool(...)` then `agent-stack restart`.

## Request flow

`route_user_query` → `auto_orchestrate[_execute|_loop]` → `get_*` bodies +
`get_guardrails` → workflow phases → `loop_capture` → `verify-loop` gates.
See `workflows/pipelines/`.
