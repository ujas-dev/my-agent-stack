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
