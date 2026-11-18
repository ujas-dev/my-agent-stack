# agent-stack

**A single MCP server that turns any AI coding agent into a full software firm.**

`agent-stack` exposes **94 specialist agents**, **463 skill packs**, **145 slash commands**, **5 canonical workflow pipelines**, **128 rule files (2 operative + 126 upstream packs)**, and a **binding cybersecurity charter** through a single Model Context Protocol server. One endpoint, every client.

```mermaid
flowchart LR
    User((User)) --> Client
    subgraph Clients["MCP-capable coding agents"]
        Client[Kilo Code<br/>VS Code extension]
        Open[openCode<br/>WSL CLI]
        Agy[Antigravity-2<br/>code agent tool]
        OC[OpenClaw / AutoClaw]
    end
    Clients -- "HTTP POST /mcp" --> MCP[agent-stack-mcp:1.3.0<br/>localhost:666]
    MCP --> Core[agents/ skills/<br/>commands/ workflows/<br/>rules/ guardrails/]
```

## Live state (verified)

| | |
|---|---|
| MCP server image | `agent-stack-mcp:1.3.0` |
| Container | `agent-stack-mcp` on port `666` |
| MCP endpoint | `http://localhost:666/mcp` |
| Tools | **34** MCP tools |
| Agents | **94** specialist agents |
| Skills | **463** skill packs |
| Commands | **145** slash commands |
| Workflows | **5** canonical pipelines |
| Rules | **128** rule files (2 operative + 126 upstream) |
| Guardrails | 1 binding charter |
| Test | `curl http://localhost:666/health` |

## Supported clients

All clients are wired against the same endpoint. See [`docs/CLIENT-SETUP.md`](docs/CLIENT-SETUP.md) for the full setup.

| Client | Transport | Config path | Status |
|---|---|---|---|
| **Kilo Code** (VS Code extension) | HTTP `remote` | `%APPDATA%\Code\User\globalStorage\kilocode.kilo-code\settings\mcp_settings.json` | ✅ 34 tools |
| **openCode** (WSL CLI) | HTTP `remote` | `~/.config/opencode/opencode.jsonc` (merged into existing 1384-line config) | ✅ 34 tools |
| **Antigravity-2** (code agent tool) | HTTP `http` + `serverUrl` (new schema) | `~/.gemini/antigravity-cli/mcp_config.json` + plugin at `~/.gemini/config/plugins/agent-stack/` + skill at `~/.gemini/antigravity-cli/skills/auto-orchestrate/SKILL.md` | ✅ 34 tools + slash command + plugin (issue #71 fix) |
| **OpenClaw** | Streamable HTTP `streamable-http` | `~/.openclaw/openclaw.json` | 34 tools |
| **AutoClaw** | Streamable HTTP `streamable-http` | `~/.openclaw-autoclaw/openclaw.json` | 34 tools |

## Quick start

```bash
# 1. Start the MCP server (Docker is the recommended transport)
docker run -d --name agent-stack-mcp -p 666:666 -e PORT=666 --restart unless-stopped agent-stack-mcp:1.3.0

# 2. Register the MCP into every coding client on this machine
node mcp/install.mjs

# 3. Restart each client so it re-probes the MCP at http://localhost:666/mcp
#    (Kilo: Reload Window; openCode: restart CLI; Antigravity-2: relaunch)
```

The installer (`mcp/install.mjs`) is driven entirely by [`mcp/configs/unified.json`](mcp/configs/unified.json) — the single source of truth. Adding support for a new client = one entry under `clients` in that file.

> **Host stays clean.** The container owns `node_modules` (installed at
> image build time). Never run `npm install` on the host — run the server
> and tests inside the container (`docker exec -w /workspace
> agent-stack-mcp node mcp/test-mcp.mjs`). Only `mcp/install.mjs` runs on
> the host (it needs no dependencies). See
> `rules/agent-stack-discipline.md` § "Container + runtime conventions".

## The 34 MCP tools

```mermaid
flowchart TB
    subgraph Front["Front door (call FIRST)"]
        RUQ[route_user_query]
        AO[auto_orchestrate]
        AOL[auto_orchestrate_loop]
        AOX["auto_orchestrate_execute<br/>(does the whole dispatch server-side)"]
    end
    subgraph Triage["Triage + search"]
        TQ[triage_query]
        SC[search_catalog]
        CA[catalog_audit]
    end
    subgraph Catalog["Catalog reads"]
        LA[list_agents] & GA[get_agent]
        LS[list_skills] & GS[get_skill]
        LC[list_commands] & GC[get_command]
        LR[list_rules] & GR[get_rule]
        LW[list_workflows] & GW[get_workflow]
    end
    subgraph Guard["Security"]
        GGS[get_guardrails]
        GCH[guardrail_check]
    end
    subgraph Loop["Self-improvement"]
        LCP[loop_capture]
        LAD[loop_advance]
        LEX[loop_execute]
        LST[loop_status]
    end
    subgraph Meta["Health + ops"]
        SO[stack_overview]
        HC[health_check]
        RC[refresh_catalog]
        QS[query_stats]
    end
    subgraph Gate["Grounding and benchmarks"]
        GS[grounding_start] & GE[grounding_register_evidence] & GSU[grounding_submit] & GRL[grounding_release]
        BR[benchmark_register] & BC[benchmark_record_case] & BP[benchmark_report]
    end
```

Full reference with request/response examples: [`docs/MCP-API-REFERENCE.md`](docs/MCP-API-REFERENCE.md).

## Accuracy and benchmark protocol

Compliant clients can use `grounding_start` → `grounding_register_evidence` → `grounding_submit` to validate structured claims against captured evidence and declared scope. Benchmark clients can use `benchmark_register` → `benchmark_record_case` → `benchmark_report` to track pass@1, pass@k, pass^k, latency, cost, and grader receipts. These gates make unsupported submitted claims visible; they cannot control an arbitrary model that ignores the protocol. See [`docs/ACCURACY-AND-HARNESS.md`](docs/ACCURACY-AND-HARNESS.md).

## How a query flows through the system

```mermaid
sequenceDiagram
    participant U as User
    participant C as Client (Kilo/openCode/Antigravity-2)
    participant M as agent-stack-mcp:1.3.0
    participant S as agents/ + skills/ + commands/ + workflows/ + rules/ + guardrails/

    U->>C: types request (single or multi-line)
    C->>M: tools/call(name="route_user_query" or "auto_orchestrate", {query: "..."})
    M->>S: read agents/, skills/, commands/, workflows/, rules/, guardrails/
    S-->>M: catalog + bodies
    M-->>C: plan (mode, workflow, agents, skills, rules) + bodies
    C->>C: model pastes ready_to_use_prompt as next message
    C->>C: executes end-to-end
```

## Architecture

The single MCP server is the only place new tools are registered. Clients are dumb shells around the HTTP transport. Adding a new tool = one `server.tool(...)` line in `mcp/mcp-server.js`, then restart the container — every client sees it on next reconnect. Full diagrams: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Adding a new code agent (or any other tool)

| To add a new... | Edit | File |
|---|---|---|
| MCP tool | `mcp/mcp-server.js` | `server.tool("name", ...)` |
| Agent | `agents/<name>.md` | Frontmatter + body |
| Skill | `skills/<name>/SKILL.md` | Frontmatter + body |
| Command | `commands/<name>.md` | Frontmatter + body |
| Workflow | `workflows/<name>.yaml` | YAML phases |
| Rule | `rules/<file>.md` | Body |
| Client | `mcp/configs/unified.json` | `clients.<new-client>` |

No `integrate.mjs` or per-client regeneration step. The installer is a read-only consumer of `unified.json`.

## Tests + verification

```bash
# Live smoke test (writes 14 example configs to a temp HOME)
node mcp/test-install.sh

# Health
curl http://localhost:666/health

# Full tool list
curl -sX POST http://localhost:666/mcp -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\",\"params\":{}}" | python3 -m json.tool

# Protocol discovery (server identity / counts)
curl -sX POST http://localhost:666/mcp -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"server/discover\"}" | python3 -m json.tool
```

## Publication and contribution

- [License](LICENSE) — default license and licensing strategy
- [Third-party notices](THIRD_PARTY_NOTICES.md) — retained material and notice obligations
- [Provenance](PROVENANCE.md) — source, adaptation, and refresh record
- [Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md)
- [Release checklist](RELEASE_CHECKLIST.md)

The repository-level license applies to original agent-stack material only;
third-party material remains subject to its own terms. License and provenance
review is not legal advice.
