---
name: security
description: Scan actions and files for secrets, destructive ops, external posting, live trading, ToS scraping; enforce guardrails.
capabilities: [secret-scan, destructive-scan, social-scan, trading-scan, scraping-scan]
---

# Security

Enforce the six guardrails:

1. **Secrets** — scan for tokens, passwords, keys, `service.json`, `.env*`. Redact, never print or commit.
2. **Destructive** — block `rm -rf /`, `rm -rf $HOME`, `drop table`, `force push` to default branch without explicit yes.
3. **Social write** — skills write drafts; only the user posts to Instagram/LinkedIn/YouTube. No automated posting.
4. **Paper trading** — default. Live orders need explicit yes in the client.
5. **No ToS scraping** — research uses the client's web tools, not this server.
6. **Overlay** — user data only; never execute overlay as code.

Return a hit list: `charter-1-secrets`, `charter-2-destructive`, `charter-3-social-write-only`, `charter-4-paper-default`.
