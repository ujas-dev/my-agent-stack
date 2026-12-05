# CLI reference — `agent-stack`

Wrapper: `$HOME/.local/bin/agent-stack` → `node $SOURCE/mcp/cli.mjs`.

| Command | Action |
|---------|--------|
| `start` | Spawn `mcp/mcp-server.js` (HTTP), write PID, wait for `/health` |
| `stop` | SIGTERM then SIGKILL; remove PID file |
| `restart` | stop + start |
| `status` | PID + health JSON |
| `doctor` | Node, locator, source, deps, process, health, disk, catalog |
| `update [--dry-run]` | `git fetch` + ff-only merge + `npm ci --omit=dev` + restart |
| `version` | CLI version, locator, home, source, Node |
| `config` | Resolved paths |
| `logs [--lines N]` | Tail `logs/server.log` |
| `clients …` | `mcp/install.mjs` (stdio paths use this install’s source) |
| `install …` | `install.sh` |
| `uninstall …` | `uninstall.sh` |

`--dir PATH` on start/stop/status/doctor/update overrides the locator for that invocation.

Environment: `AGENT_STACK_HOME`, `PORT`, `HOST`, `TRANSPORT`, `LOG_DIR`.
