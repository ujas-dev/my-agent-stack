---
description: Review the current diff with evidence.
---

# review — Review the current diff with evidence

Review pending changes before they are committed or applied.

**What it does**
- Lists modified/untracked files (`git status --short`)
- Shows the working diff (`git diff`)
- Applies `evidence-claims`: every statement about a change cites a file or command
- Applies `reviewer`: issues APPROVE / APPROVE_WITH_CHANGES / REJECT with reasons
- Reports remaining risks and what still needs testing

**CLI**
- `agent-stack review` — review the current working tree
- `agent-stack review --file=<path>` — review one file's diff
- `agent-stack review --since=<commit>` — review commits since a ref

**Rules**
- No auto-apply of advisory simplifications — the user decides
- Review output is evidence, not a verdict the server enforces
- Cite file paths and line numbers for every finding

Output: a review report with findings, risks, and a recommendation.
