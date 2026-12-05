---
name: notes-vault
description: Local markdown notes. Link, don't dump. No Electron vault in core. Prefer one note per topic; record decisions with date; user owns the folder.
---

# Notes-vault

A lightweight, local notes practice — no bundled Electron app, no cloud sync:

- One markdown note per topic, under a user-owned folder (default `notes/` next to the install home, or wherever the user points).
- Link notes with relative markdown links (`[[topic]]` or `[topic](topic.md)`); don't dump everything into one file.
- Record decisions with date: `2026-12-05: decided X because Y`.
- The user owns the folder; agent-stack reads it but never writes notes without being asked.
- No full-text search index built in — use `grep`/`rg` or the client's search.

This skill documents the convention; it doesn't ship a vault UI.
