---
name: client-register
description: Register this MCP server into coding clients (Hermes, OpenCode, Cursor, Claude Code, Copilot, Continue, Codex, WindSurf) via snippet map; stdio entry points to this install's server.mjs.
---

# Client-register

Write the agent-stack stdio entry into each client's MCP config so the client can launch `node <source>/server.mjs`.

**Supported clients and config files:**
- hermes: `~/.hermes/config.yaml` → `mcp_servers.agent-stack-tiny`
- opencode: `~/.config/opencode/opencode.jsonc` → `mcp.agent-stack-tiny`
- cursor: `~/.cursor/mcp.json` → `mcpServers`
- claude-code: `~/.claude.json` → `mcpServers`
- copilot: `<workspace>/.vscode/mcp.json` → `servers`
- continue: `~/.continue/config.json` → `experimental.modelContextProtocolServers`
- codex-cli: `~/.codex/config.toml` → `[mcp_servers.agent-stack-tiny]`
- windsurf: `~/.codeium/windsurf/mcp_config.json` → `mcpServers`

**Merge, never overwrite.** Read the existing file, add or replace only the `agent-stack-tiny` key, preserve every other key, then write back. If the file doesn't exist, create just the needed section.

**Stdout entry:** `command: node`, `args: [<source>/server.mjs]`. HTTP URL fallback: `http://<host>:<port>/mcp`.

**Safety:** never print or commit secrets that may already live in those config files.

**CLI surface:** `agent-stack clients [--client=X] [--dry-run] [--uninstall]`. Server endpoints: `GET /clients`, `POST /clients/register`.
