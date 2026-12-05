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

## Native runtime conventions (binding)

- Canonical runtime is a **native Node.js process**, not Docker. Install with
  `bash install.sh` (optional `--dir`). Default home: `~/.agent-stack`.
  Custom home is recorded in `~/.config/agent-stack/install.json`.
- `node_modules` lives only inside the **install source** (`$HOME/source` or
  an in-place clone). The development worktree stays dependency-free unless
  that worktree **is** the install source (`install.sh --dir "$PWD"`).
- Process control: `agent-stack start|stop|restart|status|doctor|update`.
  PID file: `$HOME/supervisor/server.pid`. Logs: `$HOME/logs/`.
- Complete removal is `bash uninstall.sh` (or `agent-stack uninstall`).
  `install.sh` never uninstalls. Uninstall stops the process, unregisters
  clients, removes the wrapper, PATH snippets, runtime, managed clone, and
  locator. In-place installs keep the git clone unless `--purge-source`.
- `mcp/install.mjs` still writes coding-client configs (host `$HOME`).
- Port is **666**, bind **127.0.0.1** by default. Change via `install.sh --port`
  / `--host` or the locator; keep `mcp/configs/unified.json` in sync.
- `mcp/docker/` is optional leftover, not required.
- A `node_modules/` in a non-install worktree is a violated rule: delete it.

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
