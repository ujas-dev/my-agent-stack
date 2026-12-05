# agent-stack tiny

Clean-room harness edition. Core tree is this `tiny/` folder.

```bash
bash tiny/install.sh                  # prompt; default ~/.agent-stack-tiny port 666
bash tiny/install.sh --dir /opt/t --port 777 --non-interactive
agent-stack-tiny start
curl http://127.0.0.1:777/health
# UI
xdg-open http://127.0.0.1:777/ui
bash tiny/uninstall.sh --yes          # default or locator home
bash tiny/uninstall.sh --dir /opt/t --yes
```

No npm. Node stdlib only. Overlay: `~/.agent-stack-tiny/overlay` (or `$HOME/overlay`) for user-added packs via `overlay_add`.

See `docs/TINY-CLEAN-ROOM-PLAN.md`.
