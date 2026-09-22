# Client Setup — every supported coding tool

One MCP endpoint serves all clients: `http://localhost:666/mcp`
(health: `http://localhost:666/health`). Start it first:

```bash
docker compose -f mcp/docker/docker-compose.yml up -d --build
curl http://localhost:666/health
```

Then register all clients with one command (reads
`mcp/configs/unified.json`, the single source of truth):

```bash
node mcp/install.mjs                    # all detected clients
node mcp/install.mjs --dry-run          # preview, write nothing
node mcp/install.mjs --client=opencode,cursor
node mcp/install.mjs --std              # stdio transport instead of HTTP
```

Restart each client afterwards so it re-probes the endpoint.

## Per-client reference

| Client | Config file | Transport shape |
|---|---|---|
| Kilo Code (VS Code extension) | `%APPDATA%\Code\User\globalStorage\kilocode.kilo-code\settings\mcp_settings.json` | `remote` + `alwaysAllow` |
| Kilo Code AI tool (project-level) | `./.kilo/kilo.jsonc` in your repo | `remote`, `enabled: true` |
| VS Code Copilot Chat (project-level) | `<workspace>/.vscode/mcp.json` | `http` |
| opencode (v2) | `./opencode.json` (project, effective) or `~/.config/opencode/opencode.json` (global) | flat `mcp.agent-stack` with `type: remote` — NO `servers` wrapper (v2 ignores `mcp.servers.*`) |
| Antigravity-2 / agy | `~/.gemini/antigravity-cli/mcp_config.json` + plugin at `~/.gemini/config/plugins/agent-stack/` + skill at `~/.gemini/antigravity-cli/skills/auto-orchestrate/` | `http` + `serverUrl` |
| Antigravity legacy | `~/.gemini/config/mcp_config.json` | `http` + `serverUrl` |
| Claude Code | `~/.claude.json` | `http` |
| Continue.dev | `~/.continue/config.json` | `streamable-http` |
| Cursor | `~/.cursor/mcp.json` | plain `url` |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` | `serverUrl` |
| OpenAI Codex CLI | `~/.codex/config.toml` | `[mcp_servers.agent-stack]` |
| Hermes | `~/.hermes/config.yaml` | `mcp_servers.agent-stack` mapping |

Remote snippet (all HTTP clients):

```json
"agent-stack": {
  "url": "http://localhost:666/mcp",
  "headers": { "Accept": "application/json, text/event-stream" }
}
```

Stdio fallback (no Docker): `node mcp/mcp-server.js` — requires a host
`npm install`, which the discipline rules forbid. Prefer Docker.

## Verify per client

```bash
node mcp/test-install.sh   # renders every client config into a temp HOME
```

Each client must show **21 tools**. If a client shows fewer, restart it
(stale probe) and re-check `curl http://localhost:666/health`.
