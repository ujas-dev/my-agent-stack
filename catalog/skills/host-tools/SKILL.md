---
name: host-tools
description: Use ffmpeg, blender, or a browser only if present on PATH. Detect with `command -v`. If missing, say so. Never vendor those binaries in this package — it must stay tiny.
---

# Host-tools

Some agent-stack features need external media tools:

- **ffmpeg** — audio/video conversion
- **blender** — 3D / rendering
- **chromium / chrome** — browser UI opener

**Detect before use.** Run `command -v ffmpeg` / `command -v blender` / `command -v chromium`. If missing, report "not on PATH — install it first" and stop. Never attempt to download, compile, or vendor these binaries — that would blow the tiny size budget.

**Fallback.** If ffmpeg/blender are missing, offer a non-media path (e.g. text-only design-tokens instead of a video render; ASCII/fallback UI instead of a browser window).

This skill keeps agent-stack dependency-free: it orchestrates host tools, it doesn't ship them.
