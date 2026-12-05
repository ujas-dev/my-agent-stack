---
name: evidence-pr
description: A change is not done until tests, review, and the PR body cite what was checked. List commands run, results, and remaining risks. Never claim CI green without running it.
---

# Evidence-pr

Before a pull request (or any "done" claim) is acceptable:

1. **Tests ran.** Command + exit code + output tail. `node test.mjs` passed.
2. **Reviewed.** A reviewer (or the reviewer agent) issued APPROVE / APPROVE_WITH_CHANGES / REJECT with reasons.
3. **PR body cites evidence.** Lists: commands run, their results, pack versions, RSS before/after, remaining risks.
4. **No unverified claims.** Do not say "CI green", "tests pass", or "performance improved" unless you ran the command and have the output.

If any of the four is missing, the change is not done. Return what's missing and the evidence still needed.
