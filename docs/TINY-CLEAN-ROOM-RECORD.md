# Clean-room record — tiny edition (research phase)

**Date:** 2026-12-05  
**Branch:** `tiny/clean-room`  
**Implementer:** Agent Stack Intelligence  

## 1. Abstract design and acceptance

See `docs/TINY-CLEAN-ROOM-PLAN.md`. Acceptance for the first slice: core tree `< 5 MiB`, MCP health + tools/list, no copied upstream skill/agent text.

## 2. Sources consulted (public README / product / paper only)

No source trees used as implementation templates. Consulted:

- china-qijizhifeng/agentic-harness-engineering (AHE paper/README)
- Jakeschincariol instagram/youtube/linkedin/replica/founder/day-trader skill READMEs
- msitarzewski/agency-agents README
- Panniantong/agent-reach README
- deepseek-ai/deepseek-harness README + architecture page
- obra/superpowers README
- mattpocock/skills README
- affaan-m/ECC README
- langflow-ai/langflow README
- garrytan/gstack README
- stablyai/orca README
- microsoft.com Agent Framework / AutoGen migration docs
- code-yeongyu/oh-my-openagent README
- pydantic.dev harness capability lists (sandbox/browser as *optional host* capabilities)
- Existing agent-stack `docs/CLEAN-ROOM-POLICY.md` and measured resource notes

Remaining listed URLs (Blender, FFmpeg, Three.js, Remotion, Obsidian, shadcn, etc.) were classified from **public identity** (known runtimes / design systems) as **host tools or optional packs**, not core.

## 3. Independent implementation decision

- New Go (preferred) or zero-dep Node MCP core; original markdown catalog ≤ ~60 short files.
- Index + lazy packs; UI = one HTML file.
- Domain skills rewritten from *capability lists*, never from SKILL.md contents of those repos.

## 4. Copied / adapted / excluded

- **Copied:** none of upstream skill/agent prompt text.
- **Written original (this branch):** `tiny/catalog/**`, `tiny/server.mjs` (stdlib MCP), CLI, install/uninstall, HTML UI.
- **Excluded from core:** npm, fonts, XSD, FFmpeg, Blender, scrapers, posting automation.

## 5. Scans

Not applicable until code lands. Phase 7 of the plan requires similarity + secret scans before any tiny release.
