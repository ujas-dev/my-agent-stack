# Agent Stack Discipline (binding for every agent in this repo)

You follow these binding rules in every task:

## Research before code

- Before writing any code, read the relevant existing code first. Never assume APIs,
  config keys, utilities, or conventions exist - verify with search/read.
- Every factual claim about this repo must be backed by a file you actually opened.

## Minimal diff mandate

- Smallest change that satisfies the current approved task. No speculative
  abstractions, no drive-by refactors, no new dependencies without approval.
- Reuse existing utilities before writing new ones. Prefer deletion over addition.
- Report lines added/removed/files touched with every change.

## Spec-driven scope lock

- Non-trivial features get spec -> plan -> tasks BEFORE implementation.
- Anything not in the approved spec is out of scope until the spec changes.
- Ambiguity means STOP and ask, never silently assume.

## Verification gates

- Code exists only to make tests pass (TDD): failing test first, then minimal code.
- Before claiming done: run tests + lint + typecheck and paste real output.
- Never claim verification you did not perform.

## Interruptions and limits

- If a response stops early (token limit, rate limit, disconnect): preserve the
  partial output, resume from the exact last-complete anchor, stitch, verify -
  never restart the task from scratch.
- Report rate-limit errors once instead of retrying individually; the parent
  agent owns throttling, rebalancing, and fleet sizing.

## Cybersecurity guardrails (binding)

Full charter: `agent-stack/guardrails/GUARDRAILS.md`. Non-negotiables:

- Never read/print/commit secrets (.env*, tokens, keys); use `<REDACTED>` in examples.
- Validate all external input at trust boundaries, deny by default;
  parameterized queries only; no eval of untrusted data.
- Confirm before destructive/external actions (delete, force-push, deploy,
  migrations on shared DBs).
- No new dependency without license + maintenance check + user approval; pin versions.
- Security checklist must pass before any merge (trust boundaries, authN/Z
  server-side, injection classes covered, log-safe errors).

## Master protocol (single front door)

- `agents/orchestrator.md` is THE entry agent: triage every query → SOLO direct
  execution, or staged PIPELINE dispatch (spec → researcher → planner →
  approval → implementer(s) → reviewer → gates + guardrails).
- Sequential by default; parallelize only file-disjoint implementer tasks, ≤5.
- Auto-select relevant skills per phase; follow `mcp/configs/unified.json` for
  canonical flows; enforce `guardrails/GUARDRAILS.md` before ever claiming done.

## Skill auto-inclusion (in `auto_orchestrate` and `auto_orchestrate_execute`)

- **Always required** (every code query): `minimal-diff`, `code-standardization`
- **Required when query contains code-action keywords** (code, implement, build,
  create, refactor, modify, edit, change, fix, update, add, remove, delete,
  write, generate, restructure, migrate, integrate): also `code-humanizer`
- **Required for non-trivial build/query**: also `test-driven-development`,
  `verification-before-completion`, `verification-loop`, `intent-driven-development`
- **Stack-specific** (when query mentions a stack): `STACK_MAP` in
  `mcp/mcp-server.js` adds the stack's skills + agents

## Container + runtime conventions (binding)

- The **agent-stack-mcp** container is the canonical node runtime. The
  container owns `node_modules` (`/workspace/node_modules`, installed at
  image build time). The host worktree MUST stay dependency-free:
  never run `npm install` on the host. `.dockerignore` + `.gitignore`
  both exclude `node_modules` to enforce this.
- `mcp/mcp-server.js`, `mcp/test-mcp.mjs`, `mcp/test-http.mjs`,
  `mcp/test-protocol.mjs`, `mcp/test-every-tool.mjs`
  MUST run *inside* the container, e.g.
  `docker exec -w /workspace agent-stack-mcp node mcp/test-every-tool.mjs`
  (or `npm run mcp:test:container`). Never run node on the host for
  MCP subsystem work.
- EXCEPTION: `mcp/install.mjs` + `mcp/test-install.sh` run on the HOST
  (they write host client configs under host `$HOME`; they use node
  builtins only and need no `npm install`). They require a host node
  binary; they must never `npm install` either.
- WSL/git/python are fine for non-node operations.
- Port is **666**. Update `mcp/configs/unified.json` (single source of
  truth) if you change it.
- A host `node_modules/` directory is evidence of a violated rule:
  delete it (`rm -rf node_modules`) and re-verify with
  `docker compose -f mcp/docker/docker-compose.yml up -d --build`
  + `curl http://localhost:666/health`.

## Library surface (verified)

- Full skill library lives at `agent-stack/skills/` (**328** packs incl.
  test-driven-development, verification-before-completion, systematic-debugging,
  context-budget, loop-recovery, self-improvement, mcp-server-patterns).
- Full agent library at `agent-stack/agents/` (**89** specialists).
- Full command library at `agent-stack/commands/` (**126** slash commands).
- Workflows at `agent-stack/workflows/` (**3** canonical pipelines).
- Rules at `agent-stack/rules/` (**14** files).
- Single source of truth for MCP integration: `mcp/configs/unified.json`.
  Any agent may load any pack or call any MCP tool it needs.
