---
description: Open the control UI.
---

# desktop — Open the control UI

Opens the Hermes-like desktop control UI for this agent-stack install.

**What it does**
- Launches the browser-opener (`desktop/open.sh`) against `http://<host>:<port>/ui`
- Preferred: Chromium/Chrome in `--app` mode (own window, no address bar)
- Fallbacks: `xdg-open`, `open`, or print the URL if no browser is on PATH
- Reports the URL opened and the binary used (or "no browser available")

**CLI**
- `agent-stack desktop` — open `/ui` on the running server
- `agent-stack desktop --port=9999` — open a specific port
- `agent-stack ui` — alias (starts server if not running, then opens)

**Server surface**
- `GET /ui` — returns `ui/index.html` (self-contained dashboard: packs, clients, logs, metrics)
- `GET /ui/pack` — toggles pack enable/disable via the UI

**Evidence to report**
- Browser binary found (or none), URL opened, success/failure

This is the user-facing desktop surface of agent-stack — tiny, dependency-free, and instant.
