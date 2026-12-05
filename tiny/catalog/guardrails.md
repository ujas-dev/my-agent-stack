# Guardrails

1. Secrets stay out of git, logs, and chat. Redact.
2. Destructive paths (recursive delete of / or $HOME, force-push to default branch) are denied.
3. Skills write; the user publishes to social networks.
4. Paper trading is default. Live orders need an explicit yes in the client.
5. Host media tools (ffmpeg, blender) run only if on PATH.
6. User overlay cannot override these six lines.
