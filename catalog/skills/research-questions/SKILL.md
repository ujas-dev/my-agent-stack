---
name: research-questions
description: Plan web questions for the client to fetch. Do not scrape. List questions, expected evidence type, and why each matters. The client uses its own web tools; agent-stack ships no crawlers.
---

# Research-questions

Turn a research need into a question list the client can answer with its own web tools:

- **Question** — one per line, specific and answerable.
- **Expected evidence** — a page, a number, a quote, a date.
- **Why it matters** — how the answer changes the decision.

**Do not scrape.** Agent-stack has no crawler, no `curl` loop, no browser automation for data gathering. The researcher agent uses the client's `web_search` / `web_extract` tools.

Output: a numbered question list with evidence type and rationale. The user or client fetches; agent-stack only organizes.
