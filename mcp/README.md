# agent-stack MCP Server

A single MCP (Model Context Protocol) server that exposes the entire agent-stack
to every compatible AI coding tool. One config — every tool gets 94 agents,
463 skills, 145 commands, 5 workflow pipelines, 128 rules (2 operative + 126 upstream), and the binding
cybersecurity charter.

## Quick Start

```bash
# 1. Build the image (or pull a prebuilt one)
docker build -f mcp/docker/Dockerfile -t agent-stack-mcp:1.3.0 .

# 2. Run the container
docker run -d --name agent-stack-mcp -p 666:666 -e PORT=666 --restart unless-stopped agent-stack-mcp:1.3.0

# 3. Verify
curl http://localhost:666/health
# -> {"status":"ok","version":"1.3.0","transport":"http","port":666}

# 4. Register the MCP into every coding client (one command)
node mcp/install.mjs

# 5. Restart each client so it re-probes the MCP at http://localhost:666/mcp
```

The installer supports: Kilo Code, opencode, Antigravity-2 / Gemini CLI,
Claude Code, Continue.dev, Cursor, Windsurf, VS Code Copilot Chat, Codex CLI,
and Hermes (10 clients). The full client list, per-client paths, and schema
shapes live in [`mcp/configs/unified.json`](configs/unified.json) — the
single source of truth.

## The 34 MCP tools

```mermaid
flowchart TB
    subgraph FD["Front door (call FIRST)"]
        RUQ["route_user_query<br/>SOLO/PIPELINE directive"]
        AO["auto_orchestrate<br/>plan only"]
        AOL["auto_orchestrate_loop<br/>plan + loop_id"]
        AOX["auto_orchestrate_execute<br/>plan + all bodies<br/>+ ready_to_use_prompt"]
    end
    subgraph TR["Triage + search"]
        TQ[triage_query]
        SC[search_catalog]
        CA[catalog_audit]
    end
    subgraph CR["Catalog reads"]
        L1[list_agents]:::cat
        G1[get_agent]:::cat
        L2[list_skills]:::cat
        G2[get_skill]:::cat
        L3[list_commands]:::cat
        G3[get_command]:::cat
        L4[list_rules]:::cat
        G4[get_rule]:::cat
        L5[list_workflows]:::cat
        G5[get_workflow]:::cat
    end
    subgraph SG["Security"]
        GG[get_guardrails]
        GC2[guardrail_check]
    end
    subgraph SI["Self-improvement"]
        LC[loop_capture]
        LA2[loop_advance]
        LE[loop_execute]
        LS[loop_status]
    end
    subgraph MT["Meta + ops"]
        SO[stack_overview]
        HC[health_check]
        RC[refresh_catalog]
        QS[query_stats]
    end
    classDef cat fill:#fef3c7,stroke:#92400e
```

### Tool reference (compact)

| Tool | Purpose |
|---|---|
| `route_user_query` | SOLO greeting or PIPELINE directive — call this FIRST with the user text |
| `auto_orchestrate` | Plan: mode (SOLO/FIX/VERIFY/PIPELINE), workflow, agents, skills, rules |
| `auto_orchestrate_execute` | **Server does the full dispatch.** Returns plan + full bodies of every selected skill, agent, workflow, guardrails, rules, plus a pre-built `ready_to_use_prompt` you paste as the next model message. **Use this for any non-trivial request.** |
| `auto_orchestrate_loop` | Plan + a `loop_id` for long-running / retry-able work |
| `triage_query` | Mode-only triage, no agent/skill expansion — returns `confidence`, `matched_keywords`, `agent_candidates` |
| `search_catalog` | Ranked full-text search across agents, skills, commands, rules, and workflows |
| `catalog_audit` | Structural audit: broken skills, phantom references, count drift vs `stack.json` |
| `list_agents` / `get_agent` | Browse or fetch the 94 agents |
| `list_skills` / `get_skill` | Browse or fetch the 463 skill packs |
| `list_commands` / `get_command` | Browse or fetch the 145 slash commands |
| `list_rules` / `get_rule` | Browse or fetch the 128 rule files |
| `list_workflows` / `get_workflow` | Browse or fetch the 5 pipeline YAMLs |
| `get_guardrails` | The binding cybersecurity charter (auto-required before any auth/input/file/network/crypto work) |
| `guardrail_check` | Maps a planned action to the specific charter sections it triggers, with citations |
| `loop_capture` / `loop_advance` / `loop_execute` / `loop_status` | Self-improvement: record outcomes, drive the step state machine, advance steps, inspect the ledger |
| `stack_overview` | Version, catalog revision, counts, and the recommended boot path |
| `health_check` | `{status, version, uptime, port, pid, memory, catalog_revision, tools}` |
| `refresh_catalog` | Rebuild the in-memory index after editing the catalog on disk |
| `query_stats` | Per-tool request counts and error rates from the query log |

Full reference with request/response examples: [`docs/MCP-API-REFERENCE.md`](../docs/MCP-API-REFERENCE.md).

## Architecture

```mermaid
flowchart TB
    subgraph Clients
        C1[Kilo Code]
        C2[openCode]
        C3[Antigravity-2]
    end
    subgraph Docker["Docker host"]
        subgraph Ctr["agent-stack-mcp:1.3.0 container"]
            HTTP["HTTP transport<br/>:666/mcp<br/>Streamable"]
            Srv["mcp-server.js<br/>(Node 20)"]
            FS1[agents/]
            FS2[skills/]
            FS3[commands/]
            FS4[workflows/]
            FS5[rules/]
            FS6[guardrails/]
        end
    end
    C1 -- "POST /mcp" --> HTTP
    C2 -- "POST /mcp" --> HTTP
    C3 -- "POST /mcp" --> HTTP
    HTTP --> Srv
    Srv --> FS1
    Srv --> FS2
    Srv --> FS3
    Srv --> FS4
    Srv --> FS5
    Srv --> FS6
```

### Why new tools show up automatically (and used not to)

**v1.0.1+ (fixed)**: The MCP server used to hard-code a 14-tool list in its
discovery payload. Antigravity-2 and opencode cached that list and only
re-probed on a `listChanged` notification. New tools were invisible. **Now:**
the server builds the discovery payload from a live probe of its own
registered tool map on every request, so the catalog is always in sync
with the code. New tools are visible to every client on next reconnect.

## Unified installer

```bash
node mcp/install.mjs                    # register into every detected client
node mcp/install.mjs --dry-run          # show what would change, write nothing
node mcp/install.mjs --client=antigravity-2,opencode  # target a subset
node mcp/install.mjs --uninstall        # remove from every client
node mcp/install.mjs --std              # use stdio transport instead of HTTP
AGENT_STACK_MCP_URL=http://host:666/mcp node mcp/install.mjs   # custom URL
```

The installer is **driven entirely by `mcp/configs/unified.json`**. Adding
support for a new client = one entry under `clients` in that file. The
installer does not modify any other file.

### What the installer writes

For each detected client, the installer writes the right per-client snippet
in the right per-client config path:

| Client | Path | Schema |
|---|---|---|
| Kilo Code | `%APPDATA%\Code\User\globalStorage\kilocode.kilo-code\settings\mcp_settings.json` | `{ mcp: { 'agent-stack': { type: "remote", url, headers, alwaysAllow } } }` |
| openCode (WSL) | `~/.config/opencode/opencode.jsonc` (merged in-place) | `{ mcp: { 'agent-stack': { type: "remote", url, headers, enabled, alwaysAllow } } }` |
| Antigravity-2 (direct) | `~/.gemini/antigravity-cli/mcp_config.json` | `{ mcpServers: { 'agent-stack': { type: "http", serverUrl, headers, alwaysAllow } } }` |
| Antigravity-2 (plugin) | `~/.gemini/config/plugins/agent-stack/{plugin.json, mcp_config.json}` | Plugin manifest + MCP config (fixes issue #71) |
| Antigravity-2 (skill) | `~/.gemini/antigravity-cli/skills/auto-orchestrate/SKILL.md` | Slash command binding |
| Antigravity-2 (registry) | `~/.gemini/config/plugins.json` | `{ entries: [{ path, include_only }] }` (absolute path) |
| Claude Code | `~/.claude.json` (Windows) or workspace `.mcp.json` (project) | `{ mcpServers: { 'agent-stack': { type: "http", url, headers } } }` |
| Continue.dev | `~/.continue/config.json` | `{ 'experimental.modelContextProtocolServers': [{ name, transport: { type, url, headers } }] }` |
| Cursor | `~/.cursor/mcp.json` | `{ mcpServers: { 'agent-stack': { url, headers } } }` |
| Windsurf | `~/.codeium/windsurf/mcp_config.json` | `{ mcpServers: { 'agent-stack': { serverUrl, headers } } }` |
| VS Code Copilot | `<workspace>\.vscode\mcp.json` (per-project) | `{ servers: { 'agent-stack': { type: "http", url, headers } } }` |
| Codex CLI | `~/.codex/config.toml` | `[mcp_servers.agent-stack] url = "..."` |
| Hermes | `~/.hermes/config.yaml` | `mcp:\n  agent-stack:\n    url: ...\n    type: http` |

## Tests + verification

```bash
# Full-surface audit: all 34 tools, every resource template, all 3 prompts,
# discovery, and the HTTP edge cases
docker exec -i agent-stack-mcp sh -c 'cat > /tmp/audit.mjs' \
  < mcp/test-every-tool.mjs
docker exec agent-stack-mcp node /tmp/audit.mjs

# Or from a host that can reach the endpoint
MCP_URL=http://127.0.0.1:666/mcp node mcp/test-every-tool.mjs

# Unit tests: grounding/benchmark store, stdio client, HTTP client
docker exec -w /workspace agent-stack-mcp node mcp/test-protocol.mjs
docker exec -w /workspace agent-stack-mcp node mcp/test-mcp.mjs
docker exec -w /workspace agent-stack-mcp node mcp/test-http.mjs

# Smoke test: writes example configs to a temp HOME and dumps them
node mcp/test-install.sh

# Live health
curl http://localhost:666/health

# Full tool list
curl -sX POST http://localhost:666/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"server/discover\"}" | python3 -m json.tool
```

### Resources (read-only catalog access)

Every catalog entry is also readable as an MCP resource, so clients can browse
without a tool call:

| URI | Content |
|---|---|
| `agent://<name>` | `agents/<name>.md` |
| `skill://<name>` | `skills/<name>/SKILL.md` |
| `command://<name>` | `commands/<name>.md` |
| `rule://<name>` | a rule file (top-level or `upstream/`) |
| `workflow://<name>` | `workflows/pipelines/<name>.yaml` |
| `guardrails://charter` | `guardrails/GUARDRAILS.md` |

`resources/list` enumerates `guardrails://charter` plus every `workflow://<name>`.
Agent, skill, command and rule resources are reachable by URI but deliberately
**not** enumerated: listing 463 skill names costs the client context on every
connect for no benefit, since the model learns names from `list_skills` /
`search_catalog` on demand.

```bash
curl -sX POST http://localhost:666/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"resources/read","params":{"uri":"agent://master"}}'
```

## Adding a new code agent (or any other component)

| To add a new... | Edit | File |
|---|---|---|
| MCP tool | `mcp/mcp-server.js` | `server.tool("name", "description", {schema}, async (args) => { ... })` |
| Agent | `agents/<name>.md` | YAML frontmatter + body |
| Skill | `skills/<name>/SKILL.md` | YAML frontmatter + body |
| Command | `commands/<name>.md` | YAML frontmatter + body |
| Workflow | `workflows/<name>.yaml` | YAML phases |
| Rule | `rules/<file>.md` | Body |
| Client (Kilo, opencode, ...) | `mcp/configs/unified.json` | `clients.<new-client>` |

After editing `unified.json`, run `node mcp/install.mjs --client=<new-client>` to
write the per-client snippet. No other code change required.
