---
name: browser-optional
description: Drive a browser only if one is installed and the user asked; never scrape logged-in or ToS-protected sites from this server.
---

# Browser-optional

Use a browser only as a last resort, and only when the user explicitly asks.

**Detect first.** Check for `chromium`, `chromium-browser`, `google-chrome`, `chrome`, or `xdg-open` / `open` on PATH. If none is installed, report "no browser available" and stop — do not vendor or download a browser.

**Scope.** The browser may open the local desktop UI (`/ui`) or a public page the user names. It must not:
- scrape logged-in sites (Instagram, LinkedIn, YouTube, brokerage dashboards) against their terms,
- automate posting or DMs,
- download and run arbitrary binaries.

**Prefer client tools.** If the client has its own web_search / web_extract / browser tools, use those instead of driving a local browser.

**Output.** Report the browser binary found (or none), the URL opened, and whether the action succeeded. This skill never ships a browser binary — keeping the package tiny.
