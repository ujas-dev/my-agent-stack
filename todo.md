# agent-stack tiny — todo ledger

## In progress
- Commit and push `test.mjs` changes (pack_add/pack_remove/pack_enable/pack_disable tests) to `origin/tiny/clean-room`

## Backlog
- Confirm `pack_list_detail` disabled-filtering behavior matches intent (hidden vs. shown-with-flag) — resolved: hidden, consistent with `list_packs`, matches `pack_disable` description "Hide a pack name from the index this process"
- Review `cli.mjs` `desktop()` fallback — calls `desktop/open.sh` which may not exist; falls back to `xdg-open`/`open`

## Done
- Re-verify full test suite (25 tools green)
- Add MCP-level tests for pack_add, pack_remove, pack_enable, pack_disable in test.mjs (overlay write/remove + disabled filtering verified end-to-end)
- Commit + push all prior changes (commit 3aaaa3e, branch tiny/clean-room)
