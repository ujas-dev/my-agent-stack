# Install — native agent-stack (no Docker)

Requires **Linux or WSL2**, `git`, `curl`, **Node.js ≥ 18**, and `npm`.

## Choose the directory

| How | Where it lands |
|-----|----------------|
| `bash install.sh` then Enter | `$HOME/.agent-stack` (default) |
| `bash install.sh` then type a path | that path |
| `bash install.sh --dir /opt/agent-stack` | `/opt/agent-stack` |
| `bash install.sh --non-interactive` | default, no prompt |
| `bash install.sh --dir "$PWD"` on a clone | **in-place**: source = this clone, runtime = `./.runtime/` |

The chosen home is stored in `$HOME/.config/agent-stack/install.json` so `agent-stack` and `uninstall.sh` can find a non-default location.

Refuse paths that are too broad: `/`, `$HOME`, `/mnt/d`, `/mnt/c`.

## Layout

**Managed clone** (empty `--dir` or default):

```
$HOME_DIR/
  source/          git checkout + node_modules
  supervisor/server.pid
  logs/
  .env
  uninstall.sh     copy for removal without the original clone
```

**In-place** (directory already contains `mcp/mcp-server.js`):

```
CLONE/
  mcp/ agents/ …   your git tree (not deleted on uninstall)
  .runtime/        pid, logs, .env
```

## After install

```bash
agent-stack start
agent-stack doctor
curl http://127.0.0.1:666/health
agent-stack clients          # optional; registers coding clients
```

Default bind is **127.0.0.1:666**. Override with `--port` / `--host` at install time.

Stages (`bash install.sh --manifest`): prerequisites, directory, repository, dependencies, config, command, clients, complete.

`install.sh` never uninstalls. Use [`UNINSTALL.md`](UNINSTALL.md).

## Resource use (measured 2026-12-05, native Node v26.13.1, 4 CPUs, ~10 GiB RAM)

These are **this machine’s** numbers for `node mcp/mcp-server.js` with
`TRANSPORT=http`, catalog on disk (94 agents / 464 skills / 145 commands),
after catalog warm. They are not a guarantee on every host.

| What | Size / use | Notes |
|------|------------|--------|
| Catalog + server source (no `node_modules`, no `.git`) | **~26–28 MiB** | Almost all of it is `skills/` (~24 MiB) |
| `npm ci --omit=dev` (`node_modules`) | **~86 MiB** | 117 packages from the lockfile |
| Typical install footprint (source + deps) | **~113 MiB** | Default `~/.agent-stack/source` |
| Process RSS (resident RAM) | **~108–110 MiB** | Idle after `/health` + `server/discover`; peak RSS same after a 10-call burst |
| Process VSZ (virtual address space) | **~1.5 GiB** | Normal for Node; **not** 1.5 GiB of RAM |
| Idle CPU | **~0%** | Sleeping on the event loop; no extra cores reserved |
| Busy CPU | **brief spikes, well under 1 core** | 10× `server/discover` used 18 ticks @ 100 Hz ≈ **0.18 s** of CPU; `/health` is cheap |
| `NODE_OPTIONS=--max-old-space-size=384` | **heap cap 384 MiB** | Installer default; RSS can still sit near ~110 MiB in practice |

The native server does **not** pin a CPU quota (unlike the old Docker 1.0 CPU / 512 MiB limits). The OS scheduler shares cores with everything else. RAM grows if many MCP sessions stay open or if `auto_orchestrate_execute` loads large skill bodies into a response; it is still a single Node process, not a fleet of workers.
