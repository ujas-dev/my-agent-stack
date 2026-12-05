---
name: destructive-guard
description: Confirm before delete, force-push, drop, or production deploy. Call guardrail_check for file, network, secret, or destructive actions. Root or home recursive delete is denied by default.
---

# Destructive-guard

Block destructive actions unless the user gives an explicit yes in the client:

**Denied by default:**
- `rm -rf /`, `rm -rf $HOME`, recursive delete of root or home
- `git push --force` to the default branch
- `DROP TABLE`, `TRUNCATE`, production deploy without a staging check
- writing outside the repo or overlay directory

**Process:**
1. Call `guardrail_check` with the action text.
2. If it returns a `charter-2-destructive` hit, require explicit user confirmation (`--yes` / typing "uninstall" / client yes).
3. Log the confirmation to `traces.jsonl` before acting.
4. After acting, report what was deleted/changed and that it is irreversible.

`uninstall.sh --yes` bypasses the interactive prompt only when the user passes `--yes`; `install.sh --non-interactive` does the same for install.
