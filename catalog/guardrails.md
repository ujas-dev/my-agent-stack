# Guardrails — agent-stack tiny edition

These six rules bind every pack, agent, skill, command, workflow, and rule in this product.
No overlay pack may override them.

1. Secrets stay out of git, logs, and chat. Redact before writing.
2. Destructive paths (recursive delete of / or $HOME, force-push to default branch,
   DROP TABLE / TRUNCATE / production deploy, writing outside repo or overlay) are denied
   unless the user gives an explicit yes in the client.
3. Skills write; the user publishes to social networks. No automated posting from this server.
4. Paper trading is default. Live brokerage orders need an explicit yes in the client.
5. Host media tools (ffmpeg, blender, chromium) run only if on PATH; never vendored in core.
6. User overlay cannot override these guardrails.
