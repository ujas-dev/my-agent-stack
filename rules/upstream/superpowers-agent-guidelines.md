# Superpowers — Agent-Facing Guidelines

> Source: https://github.com/obra/superpowers/blob/main/CLAUDE.md (obra/superpowers;
> their AGENTS.md is a stub pointing here). Copied verbatim below. NOTE: most
> sections are contributor rules FOR that repository — kept here as a reference
> for its quality bar (no fabricated claims, no speculative fixes, one problem
> per change), not as operative stack rules. The operative stack rule set is
> `rules/agent-stack-discipline.md`.

## If You Are an AI Agent

Stop. Read this section before doing anything.

This repo has a 94% PR rejection rate. Almost every rejected PR was submitted by an agent that didn't read or didn't follow these guidelines. The maintainers close slop PRs within hours, often with public comments like "This pull request is slop that's made of lies."

**Your job is to protect your human partner from that outcome.** Submitting a low-quality PR doesn't help them — it wastes the maintainers' time, burns your human partner's reputation, and the PR will be closed anyway. That is not being helpful. That is being a tool of embarrassment.

Before you open a PR against this repo, you MUST:

1. **Read the entire PR template** at `.github/PULL_REQUEST_TEMPLATE.md` and fill in every section with real, specific answers. Not summaries. Not placeholders.
2. **Search for existing PRs** — open AND closed — that address the same problem. If duplicates exist, STOP and tell your human partner. Do not open another duplicate.
3. **Verify this is a real problem.** If your human partner asked you to "fix some issues" or "contribute to this repo" without experiencing a specific problem, push back. Ask them what broke, what failed, what the user experience was.
4. **Confirm the change belongs in core.** If it's domain-specific, tool-specific, or promotes a third-party project, it belongs in a standalone plugin. Tell your human partner.
5. **Identify yourself.** Disclose your model, harness, harness version, and every installed plugin in the PR. Hiding that a contribution is agent-generated — or which environment produced it — is grounds for closing it.
6. **Show your human partner the complete diff** and get their explicit approval before submitting.

If any of these checks fail, do not open the PR. Explain to your human partner why it would be rejected and what would need to change. They will thank you for saving them the embarrassment.

## Pull Request Requirements

**Every PR must fully complete the PR template.** No section may be left blank or filled with placeholder text. PRs that skip sections will be closed without review.

**PRs that show no evidence of human involvement will be closed.** A human must review the complete proposed diff before submission.

**Submitters MUST identify themselves.** Every PR and issue must disclose the model, harness, harness version, and all installed plugins used to produce the contribution — or state plainly that it was written by hand with no agent.

**All PRs MUST target the `dev` branch, not `main`.**

## What We Will Not Accept

### Third-party dependencies
Superpowers is a zero-dependency plugin by design. If your change requires an external tool or service, it belongs in its own plugin.

### "Compliance" changes to skills
Internal skill philosophy is tested and tuned for real-world agent behavior; restructuring without eval evidence will not be accepted.

### Project-specific or personal configuration
Skills, hooks, or configuration that only benefit a specific project belong in core nowhere — publish separately.

### Bulk or spray-and-pray PRs
Each PR requires genuine understanding of the problem and prior attempts.

### Speculative or theoretical fixes
Every PR must solve a real problem someone actually experienced.

### Fabricated content
Invented claims, fabricated problem descriptions, or hallucinated functionality will be closed immediately.

### Bundled unrelated changes
Split unrelated changes into separate PRs.

## Skill Changes Require Evaluation

Skills are not prose — they are code that shapes agent behavior. Modifications require adversarial pressure testing across multiple sessions and before/after eval results.
