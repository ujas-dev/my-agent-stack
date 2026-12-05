# Uninstall — complete removal on WSL2 / Linux

`uninstall.sh` is the source of truth. `agent-stack uninstall` execs it. `install.sh` does **not** uninstall.

```bash
bash uninstall.sh --yes
# or, after a custom --dir:
bash uninstall.sh --dir /opt/agent-stack --yes
# or the copy written into the install home:
bash ~/.agent-stack/uninstall.sh --yes
```

Interactive runs require typing `uninstall`. Non-TTY requires `--yes`.

## What is deleted

1. Native MCP process (SIGTERM, then SIGKILL)
2. Coding-client MCP snippets (`mcp/install.mjs --uninstall`) unless `--keep-clients`
3. `$HOME/.local/bin/agent-stack`
4. PATH blocks marked `# agent-stack command` in bash/zsh/fish rc files
5. Install home (default **or** custom, from the locator)
6. `$HOME/.config/agent-stack/install.json`

`--dir` must match the locator home (or the in-place clone path) unless `--force`.

## In-place vs managed

| Mode | Default uninstall |
|------|-------------------|
| Managed (`source/` inside home) | `rm -rf` the whole home, including the clone |
| In-place | delete `.runtime/` only; **keep the git clone** |

`--purge-source` on an in-place install also deletes the clone (extra confirm via `--yes`).

Never deletes `/`, `$HOME`, `/mnt/d`, `/mnt/c`. Never shuts down WSL. Never touches other projects.
