# agent-stack tiny

Clean-room MCP harness. This branch **is** the product.

```bash
bash install.sh
bash install.sh --dir /opt/as --port 777 --non-interactive
agent-stack start
agent-stack doctor
agent-stack desktop
bash uninstall.sh --yes
bash uninstall.sh --dir /opt/as --yes
```

No npm. Overlay packs via `overlay_add`. See TINY-CLEAN-ROOM-PLAN.md.
