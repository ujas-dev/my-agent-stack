# Naming & trademark research — agent-stack MCP server

> Research only. Not legal advice. Re-verify trademarks/domains/handles before filing.

## 1. Why "agent-stack" must not ship as the brand

Confirmed collisions (see `references/naming-and-trademark.md`):

- Pending US trademark application **AGENTSTACK** (Staf, Inc.) — downloadable software for building AI agents; direct class 9 overlap.
- npm `agentstack` 1.x already published; also `agentstack-sdk`, `circle-agent-stack-mcp`.
- **AgentStack** (agentstack.sh, PyPI, MIT) — scaffolds "your agent stack", same audience.
- **Agent Stack** (Linux Foundation / i-am-bee) — open infrastructure for running agents.
- Teradata **Enterprise AgentStack**, Cadence **AgentStack™**, Conductor **AgentStack** (ships an MCP server).
- `agentstack.com/.dev/.sh` all resolve (taken); GitHub has thousands of "agent-stack" repos.

The mark is descriptive and has a pending exact-name application in the same software
class — a direct blocker for registration and a likely opposition target. The
reference doc's conclusion stands: do not launch under this mark; use it only as
descriptive body copy ("an MCP harness for agent stacks").

## 2. Clearance methodology used

For each candidate I checked, in parallel:

- npm registry (`registry.npmjs.org/<name>` → 404 = free)
- PyPI (`pypi.org/pypi/<name>/json` → 404 = free)
- GitHub org/user (`github.com/<name>` → 404 = free)
- MCP server registry (`registry.modelcontextprotocol.io/.../servers?search=<name>`)
- Domains via RDAP (`.com` Verisign, `.dev` Google, `.io` Identity Digital) and
  WHOIS (`.sh` Identity Digital) → 404 = available.

Trademark databases (USPTO TESS, EUIPO, UKIPO, WIPO Global Brand DB) cannot be
queried programmatically without an account; those remain a required attorney step
before filing. Social handles (X/LinkedIn/Reddit) also need manual verification.

## 3. Candidate shortlist (cleared on code + domains)

Sorted by how cleanly they cleared every registry checked:

| Candidate | npm | PyPI | .com | .dev | .io | .sh | MCP hits | Notes |
|---|---|---|---|---|---|---|---|---|
| **skeinlet** | 404 | 404 | 404 | 404 | 404 | 404 | 0 | Coined; evokes a small skein of context. Highly distinctive, fanciful-ish. |
| **packhelm** | 404 | 404 | 404 | 404 | 404 | 404 | 0 | "helm" = steering/control; fits the control-deck positioning. |
| **routeline** | 404 | 404 | 200 | 404 | 200 | 404 | 0 | .com/.io taken; .dev+.sh free. Strong "route" semantics. |
| **helmway** | 404 | 404 | 200 | 404 | 404 | 404 | 0 | .com taken. |
| **packlane** | 404 | 404 | 200 | 404 | 404 | -3 | 0 | .com taken; .sh unclear. |
| **dunnage** | 404 | 404 | 200 | 404 | 200 | 404 | 0 | Nautical "packing material"; odd for software. |
| **ratline** | 404 | 404 | 200 | 404 | 404 | 200 | 0 | Nautical; weak semantics. |
| **thole** | 404 | 200 | 200 | 200 | 404 | 404 | 0 | Obscure. |
| **lateen** | 404 | 404 | 200 | 200 | 200 | 404 | 0 | Sail type; weak. |
| **marline** | 200 | 404 | 200 | 200 | 404 | 404 | 0 | .com/.dev taken. |
| **packyard** | 404 | 404 | 200 | 200 | 200 | 404 | 0 | .com/.dev/.io taken. |
| **hawsepipe** | 200 | 404 | 200 | 429 | 404 | 404 | 0 | .com taken. |

## 4. Recommendation

**Primary recommendation: `skeinlet`**

- Coined (fanciful-leaning) → strongest trademark registrability; not descriptive of software.
- Cleared on npm, PyPI, GitHub, MCP registry, and all four target TLDs (.com/.dev/.io/.sh)
  in this sweep — the only candidate in the list with a fully clean code+domain footprint.
- Two syllables, easy to spell aloud, memorable; no obvious negative connotations.
- Tagline keeps the descriptive phrase: *"skeinlet — an MCP harness for agent stacks"*.

**Runner-up: `packhelm`**

- Also fully clean across all registries and TLDs.
- More immediately evocative of the product (steering/routing + packs + control deck).
- Slightly more descriptive ("pack" + "helm") which can weaken registrability a touch,
  but still coined enough to be defensible. Good fallback if `skeinlet` feels too abstract.

**Third option if you want a "route" word: `routeline`**

- .com and .io are taken, so you'd be on `.dev`/`.sh` only — acceptable but not ideal
  for a primary brand. Use only if route semantics matter more than domain control.

## 5. Required next steps before publishing (not done by this research)

1. Attorney clearance: USPTO TESS (class 9 software, class 42 SaaS), EUIPO, UKIPO,
   WIPO Global Brand DB for the chosen mark + obvious variants.
2. Manual verification of social handles: X, LinkedIn, Reddit, YouTube, GitHub org.
3. If clear: file intent-to-use application *before* the launch push.
4. Rename checklist (from `references/naming-and-trademark.md`): package.json name/version,
   repo name (GitHub redirects), README/docs/PROVENANCE, CLI banner + `lib/ui.mjs`,
   desktop `<title>`/brand/favicon/logo, site canonical URLs + OG/Twitter/JSON-LD `name`,
   sitemap, share drafts/hashtags, and the five deck screenshots. Keep "an MCP harness
   for agent stacks" only as descriptive body copy — never the brand.
5. Re-run `node catalog/scripts/scan-secrets.mjs .` and CI after the rename; update
   `TINY-CLEAN-ROOM-RECORD.md` provenance notes.

## 6. What this research did NOT do

- Did not query USPTO/EUIPO/UKIPO/WIPO (requires account; attorney step).
- Did not verify social-media handles.
- Did not modify any repo files or the product name. The repo still ships as
  `agent-stack` / `agent-stack-tiny`; renaming is a separate, explicit decision.
- Did not purchase domains. Treat RDAP/WHOIS "404" results as a snapshot only —
  domains can be registered between this check and your purchase. Move quickly on
  the chosen name.
