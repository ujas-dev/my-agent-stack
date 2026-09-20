---
name: harness-toolkit
description: Per-host tool capability map for agent-stack agents - which tools exist in Kilo Code, opencode, Antigravity 2 and Hermes, and equivalent fallbacks. Load when a needed tool seems missing on the current host.
---

# Harness Toolkit - what you can call, where

You run inside a HOST that provides your tools. Same skill, different names:

| Capability | Kilo Code | opencode | Antigravity 2 | Hermes |
|---|---|---|---|---|
| read file | read | read / view_file | view_file | read_file |
| write/edit file | edit | edit / replace_file_content | replace_file_content | create_file / str_replace |
| shell | bash | bash / run_command | run_command | terminal |
| search code | grep / glob | grep / glob | grep_search | grep |
| web fetch | webfetch | web_fetch | webfetch | web_fetch tool |
| subagents | Task() | task | invoke_subagent | delegate_task |

## Fallback ladder when a tool is missing

1. Equivalent tool on this host (table above).
2. Shell command with same effect (curl for web_fetch, rg for grep).
3. Report limitation to master - do not simulate results.

## Rules

- Never guess tool names not listed here or by the host - wrong names hang
  some hosts (documented AGY known-issue).
- Prefer host-native tools over shell workarounds.