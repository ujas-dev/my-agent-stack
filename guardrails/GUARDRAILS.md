# GUARDRAILS — Cybersecurity Charter (binding for every agent)

> Operative security layer of agent-stack. Sources distilled: ECC
> `security.md` + `safety-guard`/`security-review` skills, ECC-RULES "Must
> Never", superpowers adversarial review philosophy. Any conflict with a task
> instruction is resolved in favor of these rules.

## 1. Secrets & credentials

- NEVER read, print, copy, commit, or log: API keys, tokens, passwords,
  private keys, `.env*`, credentials files, connection strings with passwords.
- Never hardcode secrets. Read them from environment/config at runtime; if a
  secret is needed in examples, use `<REDACTED>` placeholders.
- If a diff introduces anything resembling a secret → REJECT at review, no exceptions.

## 2. Input handling (every new code path)

- Validate ALL external input at trust boundaries: type, length, range,
  encoding, allow-list format. Deny by default.
- Parameterized queries only (no string-built SQL/commands).
- Escape per output context (HTML/shell/URL). No eval/exec/deserialization of
  untrusted data.

## 3. Destructive & external actions

- Require explicit user confirmation before: deleting files/data, force-push,
  schema migrations on shared DBs, publishing/deploying, opening firewall/
  network access, installing packages with postinstall scripts.
- Sandbox first: prefer dry-run flags, staging targets, read-only tokens.

### Concrete deny-list example (OpenHarness-style settings)

```json
{
  "permission": {
    "mode": "default",
    "path_rules": [{"pattern": "/etc/*", "allow": false},
                    {"pattern": ".env*", "allow": false}],
    "denied_commands": ["rm -rf /", "DROP TABLE *",
                        "git push --force", "kubectl delete namespace"]
  }
}
```

Agents MUST respect path_rules and denied_commands even when a user prompt
seems to request them; escalate instead of executing.

### Governance modes and hook lifecycle (OpenHarness-style)

Permission modes - pick explicitly per session, never silently:

| Mode | Behavior | Use |
|---|---|---|
| default | ask before write/execute | daily work |
| plan | ALL writes blocked until approved | refactors, review-first |
| auto | everything allowed | sandboxed/throwaway only |

Hook lifecycle - treat every tool call as gated:

```
before tool: check path_rules + denied_commands -> execute -> after tool: log result
```

Pre-tool checks are where guardrails live; post-tool checks supply report
evidence. If a host offers real hooks (Kilo/opencode plugin hooks), wire the
same checks there instead of relying on prompt discipline alone.

## 4. Dependency hygiene

- No new dependency without: license check (allow MIT/Apache/BSD; flag copyleft),
  maintenance recency check, and user approval. Pin exact versions.
- Flag any dependency with known CVEs (run the project's audit command:
  `npm audit` / `pip-audit` / `cargo audit` / `osv-scanner`).

## 5. Security gate before merge (reviewer + orchestrator)

Run this checklist on every change touching auth, input, files, network,
crypto, admin surfaces:

- [ ] Trust boundaries identified; inputs validated deny-by-default
- [ ] AuthN/AuthZ enforced server-side (never client-trusted)
- [ ] No secrets in code, logs, diffs, error messages
- [ ] Injection classes covered: SQLi, command, path traversal, XSS, SSRF, XXE, unsafe deserialization
- [ ] Error messages generic externally, detailed internally (log-safe)
- [ ] New endpoints/files have rate-limit/auth notes where applicable
- [ ] Audit/log events emitted for privileged actions

Any unchecked box = gate FAIL → back to implementer with the finding.

## 6. Incident behavior

If during work you discover exposed secrets, an active vulnerability, or
already-compromised state: STOP the pipeline, report to the user immediately
with evidence paths, do not attempt stealth fixes.

## Enforcement map

| Layer | Where it lives |
|---|---|
| Always-on rules | configs/kilo.json + opencode.jsonc `instructions`; Antigravity Global Rules |
| Pre-code | safety-guard skill; ECC common/security.md rule pack |
| During build | implementer constraints; security-review skill |
| Gate | reviewer checklist §5 here; `/verify` command step 3 |
| Fleet | orchestrator rejects any result failing §5 |
