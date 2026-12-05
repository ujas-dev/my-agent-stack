---
name: human-prose-lint
description: Strip filler and invisible characters from drafts the user will publish. Replace stock filler with plain words. Flag uniform sentence length. Skills write; the user posts. No platform login automation.
---

# Human-prose-lint

Clean draft prose before the user publishes it:

- **Strip AI-isms:** "delve", "tapestry", "leverage", "comprehensive", "in today's digital landscape", "it's important to note", "a testament to".
- **Replace filler with plain words:** "utilize" → "use", "facilitate" → "help", "substantial" → "big", "in order to" → "to".
- **Flag uniform sentence length** — mix short and long sentences for rhythm.
- **Remove invisible characters** — zero-width spaces, soft hyphens, stray control chars.
- **Shorten:** cut "that" where optional, cut "very"/"really"/"quite".

**Boundary:** skills write drafts; the user posts. This skill does not log into Instagram, LinkedIn, YouTube, or any platform.

Output: linted text plus a list of changes made (or "no changes" if clean).
