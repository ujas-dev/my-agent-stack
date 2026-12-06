# agent-stack tiny — todo ledger

## In progress
- (none)

## Backlog
- (none)

## Done
- Re-verify full test suite (25 tools green)
- Add MCP-level tests for pack_add, pack_remove, pack_enable, pack_disable in test.mjs (overlay write/remove + disabled filtering verified end-to-end)
- Confirm `pack_list_detail` disabled-filtering behavior matches intent — resolved: disabled packs are hidden, consistent with `list_packs`, matches `pack_disable` description "Hide a pack name from the index this process"
- Review `cli.mjs` `desktop()` fallback — resolved: `desktop/open.sh` is present and invoked, with a guarded `xdg-open`/`open` fallback for other platforms
- Commit + push all changes (commits 3aaaa3e, 5a3d44e; branch tiny/clean-room)
