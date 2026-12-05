# Security guardrails for agent-stack (tiny edition)

1. Secrets never enter git, logs, or chat. Redact before writing anything.
2. Destructive and external actions require explicit user confirmation:
   - recursive delete of / or $HOME
   - git push --force to the default branch
   - DROP TABLE / TRUNCATE / production deploy
   - writing outside the repo or overlay directory
3. No automated social posting (Instagram, LinkedIn, YouTube, DMs) from this server.
4. No live brokerage orders. Paper trading is default; live needs two explicit yeses.
5. No ToS scraping or logged-in-site scraping. Research uses the client's web tools.
6. Host media tools (ffmpeg, blender, chromium) run only if on PATH; never vendored.
7. User overlay files are user data; they are never executed as code by the server.
8. Overlay packs cannot override these guardrails.
