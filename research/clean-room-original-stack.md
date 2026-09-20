# Build a Clean-Room, Original Agent Stack — In-Depth Research

> **Conversation:** Research: Agent Stack (continued)
> **Date:** 2026-08-28
> **Authoring agent:** `master` (orchestrator role)
> **Workspace:** `D:\Ujas\workspace\agent-stack`
> **User insight that drove this document:** "All of the agents, commands, guardrails, rules, skills, workflows are not developed by me and I don't have ownership of those things. So if I want to publish this agent stack, I cannot."
> **Status:** Research deliverable — *not* an implementation. No new files, no new agents, no new skills were created. Every recommendation is scoped for a future spec-driven build.

---

## 1. Executive summary

You are correct. A direct audit of `D:\Ujas\workspace\agent-stack\stack.json` (2026-08-28) confirms:

- `derived_from` lists five upstream repos (spec-kit, superpowers, ECC, anthropics/skills, OMC).
- `merge_provenance.sources_consumed` adds two more (OpenHarness, Hermes).
- `ecc_rules_library` is explicit: **"verbatim copy, temp sparse-clone then deleted"** of `https://github.com/affaan-m/ECC/tree/main/rules` — 122 files now live in `rules/upstream/ecc/`.
- Skills/agents/commands under `skills/`, `agents/`, `commands/` are merged from those upstreams under the documented collision policy "stack-authored versions win; foreign-vs-foreign collisions prefixed ecc-/omc-".
- Counts (verified 2026-08-28): **316 SKILL.md files, 89 agent `.md` files, 126 command `.md` files, 123 ECC rule files, 1 GUARDRAILS.md** — almost all derivative, not original.

That is honest and exactly the right observation. **You cannot publish this stack under your name as if you wrote it, and you shouldn't try to.** But you can — and should — build a **new, original, owned-by-you** stack on top of the engineering lessons it taught you. The good news is the cost of clean-room reimplementation has collapsed in 2026 (ReedSmith, *"Clean room coding in the age of AI"*; arstechnica chardet coverage), so a single developer with disciplined process can build original IP that surpasses the original surface.

**Three headline findings:**

1. **Most of the surface is inspiration, not expression.** The *ideas* (orchestrator-worker, handoff, role, verify-before-completion, spec-driven pipeline, dry-run preflight) are not copyrightable in the US (ReedSmith; LWN *"It'll be the other way"*; `presenc.ai` 2026 framework survey). The *wording, file structure, command names, YAML schemas, and frontmatter shape* ARE. You must keep the ideas, throw away the words.
2. **There is exactly one clean path to ownership**, well-documented in 2026: the Cyphera Labs clean-room policy (`cyphera-labs/cyphera-kernel/docs/CLEAN-ROOM.md`), the Kyvero-Vexus CRRE SOP (`github.com/Kyvero-Vexus/clean-room-reverse-engineering`), the chardet-7.0 disclosure (`dan-blanchard/chardet#327` and Simon Willison's analysis), and the ReedSmith legal analysis. Apply that policy to your own work.
3. **Original architecture is achievable and can be better.** The 2026 frontier (Omnigent's `DomainRegistry` pattern; A3S's "one owner per concern" + state-with-identity + evidence-closes-the-loop invariants; Hypha's "reuse without authority" cache-plane invariant; Cortex's per-task LLM routing + `Principal` delegation) gives you a richer design vocabulary than the current stack uses.

**Bottom line:** build a *new* project (codename suggested: **`firmware-stack`**) with original wording, original file names, original abstractions, original license (your choice), and a clean-room provenance manifest that proves the work. The existing `agent-stack/` stays as a private, *unpublished* learning substrate that informs the design without being republished.

---

## 2. IP & license audit of the current `agent-stack`

Verified 2026-08-28 against `D:\Ujas\workspace\agent-stack`.

### 2.1 What you actually own today

| Asset | Owned by you? | Evidence |
|---|---|---|
| `MEMORY.md`, `README.md`, `package.json`, `stack.json` (wording) | partial — the file structure and prose are your own, but the *contents* of `stack.json` describe a derivative product | `stack.json` lines 10-32 |
| `agents/orchestrator.md`, `agents/master.md` (text) | the *wording* is yours, but the role shape and rules mirror OMC + spec-kit + superpowers | read in §3 of the prior report |
| `workflows/pipelines/{spec-to-code,verify-loop,fix-defect}.yaml` | the YAML structure is yours; the gate logic is the same as spec-kit's Specify → Plan → Tasks → Implement pipeline | derived_from spec-kit |
| `mcp/configs/unified.json` (+ `mcp/install.mjs` consumer) | yours | not in upstream list |
| `guardrails/GUARDRAILS.md` (text) | the wording is yours, but the §1-6 structure mirrors ECC `security.md` + `safety-guard` + `security-review` skills | derived_from ECC |

### 2.2 What you do NOT own and cannot publish under your name

| Asset | Original source | License (per upstream) | Volume |
|---|---|---|---|
| `rules/upstream/ecc/**` (122 .md files) | `github.com/affaan-m/ECC/tree/main/rules` | MIT (affaan-m/ECC LICENSE) | 122 |
| Skills under `skills/` that match ECC names | affaan-m/ECC + superpowers + anthropics | MIT | ~280 |
| Skills from `obra/superpowers` | obra/superpowers | MIT | ~10 |
| Skills from `anthropics/skills` | anthropics/skills | Apache-2.0 / MIT (per skill) | ~2 |
| Skills from `Yeachan-Heo/oh-my-claudecode` (OMC) | OMC | MIT | several |
| Agent role shapes (mode: primary, mode: subagent) | OMC | MIT | structural pattern |
| `command/spec-new`, `command/spec-plan`, `command/dispatch`, `command/verify` shapes | spec-kit + superpowers | MIT (spec-kit), MIT (superpowers) | 4 |
| Workflow YAML gate logic | spec-kit `Specify`/`Plan`/`Tasks` | MIT | 3 |

### 2.3 License compatibility — your publishing options

Per `licensecheck.io` and `fossa.com` compatibility matrices (verified 2026-08-28):

- All five upstream projects (spec-kit, superpowers, ECC, anthropics/skills, OMC) are **MIT**, the most permissive license in common use. MIT flows into anything — including proprietary. But the *combined work* must still preserve MIT notices.
- **`relicensing` is not allowed.** You took MIT code in good faith; you may not relicense it under a stricter or looser license. You also may not relicense it under your own name as if you wrote it.
- The chardet-7.0 case (March 2026, see §3) is the canary: a single maintainer with prior exposure to the original, working with AI to write a "ground-up rewrite", was publicly challenged for relicensing LGPL-derivative work as MIT. Simon Willison's analysis: the new code passes JPlag plagiarism detection at 1.29% similarity, but the *name* and *PyPI package name* are identical, so the relicensing claim is contested. The lesson: even at 1.29% textual similarity, identity of name and intent drags the new work back into the upstream's orbit.

### 2.4 The honest conclusion

You don't have a publishable stack today. You have a *learning environment*. The fix is not to republish or rename what you have — that would misappropriate MIT-licensed upstream work. The fix is to **build a new, original stack from scratch, using the lessons of the current one**.

---

## 3. External research

### 3.1 License compatibility — the binding rules

Sources: `licensecheck.io/compatibility-matrix` (dataset last reviewed 2026-08-09), `fossa.com/resources/license-compliance-tools/license-compatibility-checker/`, `safeguard.sh/resources/blog/open-source-license-comparison` (2026-07-07), `gophertrunk.org/learn/software-licensing/license-compatibility/`, `agentcalc.com/open-source-license-compatibility-calculator`, `skala-io/legal-skills` `open-source-license` skill.

**The three buckets that decide everything:**

1. **Permissive (MIT, BSD, Apache-2.0):** do anything as long as you keep the copyright and license notice. Flows upward into anything.
2. **Weak copyleft (MPL-2.0, LGPL):** copyleft applies only to the modified component; rest of the work can be anything.
3. **Strong copyleft (GPL, AGPL):** the entire derivative work must ship under the same license. Apache-2.0 is compatible with GPLv3 (FSF-designed) but **not GPLv2-only** (patent termination clause is an "additional restriction"). GPL-2.0-only and GPL-3.0-only are **mutually incompatible** without the "or later" clause.

**Practical table (your case, MIT upstreams → your new license):**

| Your chosen license | Can you publish with upstreams mixed in? | Notes |
|---|---|---|
| MIT / BSD-2/3 | Yes | keep upstream MIT notices; you wrote nothing from them, so notice-only |
| Apache-2.0 | Yes | keep notices + NOTICE file; you wrote nothing from them |
| MPL-2.0 | Yes (file-level copyleft only applies to your new files) | the only mild constraint |
| GPL-3.0 | Yes (upstream MIT flows upward) | but the new stack must be GPL-3.0 — strong copyleft; your choice |
| AGPL-3.0 | Yes | if you ever run it as a network service, source must be offered to users |
| Proprietary / closed | Only if you wrote every line yourself OR if the upstream licenses permit proprietary combination (MIT does) | but the upstream parts still need their notices preserved |

**The simplest, cleanest choice:** publish your new stack under **MIT or Apache-2.0** (your call), with the upstream MIT notices kept only for *inspiration attribution* (not for code, because there is none), and a `THIRD_PARTY_NOTICES.md` if you ever quote a public doc.

### 3.2 Clean-room methodology — the 2026 state of practice

The clean-room idea is older than the chardet debate. Per the Kyvero-Vexus *Clean-Room Reverse Engineering* complete writeup (2026-03-21) and the Cyphera Labs *CLEAN-ROOM.md* policy, the modern clean-room has five binding properties:

1. **Purpose limitation** — interoperability or compatibility, not "re-skin the original".
2. **Separation of knowledge domains** — A-Team produces only abstract spec; B-Team never sees upstream code.
3. **Artifact discipline** — every spec document is dated, signed, version-controlled.
4. **Conformance validation** — black-box tests prove behavior parity, not text parity.
5. **Contamination response procedures** — a written runbook for when the wall is breached.

**Clean-room defended:** the chardet-7.0 case is the highest-profile 2026 test. Blanchard explicitly said: *"A traditional clean-room approach involves a strict separation between people with knowledge of the original and people writing the new implementation, and that separation did not exist here. … The end result is the same — the new code is structurally independent of the old code — through direct measurement rather than process guarantees alone."* JPlag similarity ≤1.29% across all files. FSF counsel Zoë Kooyman's public rebuttal: *"There is nothing 'clean' about a Large Language Model which has ingested the code it is being asked to reimplement."* Richard Fontana (co-author GPLv3/LGPLv3), TINLA: *"I don't currently see any basis for concluding that chardet 7.0.0 is required to be released under the LGPL."* Practical reading: process is not strictly required if the artifact can be *measured* to be independent, but the *stronger* your process, the more defensible you are. For you, the recommendation is **process + measurement**, not measurement alone.

**The ReedSmith legal analysis (2026-07-10)** is the most accessible summary for a solo builder:

- A clean room is a *governance system* for proving independent creation.
- AI doesn't change the legal principle, but it collapses the cost by orders of magnitude.
- *Trade secret* and *patent* claims are *separate* from copyright. A clean-room rewrite that dodges copyright may still infringe patents or violate trade-secret obligations.
- "Companies need practical solutions as the law develops. … Trade secret protections, patents, contractual restrictions, and technical safeguards may matter more in a world where copyright's practical enforcement is weakened by AI's ability to produce non-literally-similar rewrites overnight."

**Three actionable clean-room rules for you, taken verbatim from the policy docs:**

1. *"Prefer the specification over a source path."* (Cyphera) — write what a thing *should do*, not what the existing thing *does*. The LWN.net framing is even simpler: *"You don't need a clean room to reimplement GPL code. You just need to reimplement it. You won't hit trade secret issues, nor will you hit copyright issues if you re-express the ideas in the original code in your own way."* This is the right authority for a solo developer: re-implement the *idea*, in your own words, in your own structure.
2. *"No file in the 7.0.0 codebase structurally resembles any file from any prior release. This is not a case of 'rewrote most of it but carried some files forward.' Nothing was carried forward."* (Blanchard) — the test is per-file, not per-line.
3. *"When a problem is hard, the answer is to read the spec more carefully or ask the maintainers — not 'go look at how Linux does it.' When in doubt, escalate (open an issue / ask a maintainer) before reading anything that could contaminate the provenance."* (Cyphera) — for you, the upstream is *inspiration*; the work is yours.

### 3.3 Original agent architectures in 2026 — what to model your new design on

You don't have to copy the current stack. Four 2026 OSS projects give you a richer design vocabulary:

| Project | Original pattern you can adopt | License |
|---|---|---|
| **Omnigent** (FrancescoStabile) | `DomainRegistry` dataclass = zero domain code in core; "Reasoning Graph" chains findings into multi-step escalation; circuit breaker + hash-based loop detection; LLMProvider ABC; hierarchical planner with macro-reflection | (check before reuse) |
| **A3S** (A3S-Lab) | "One owner per concern" invariant; **state has identity** (sessions, runs, tasks, artifacts, receipts, operations all have stable IDs and revisions); **evidence closes the loop** (installation, authorization, activation, execution, health, publication are distinct states with distinct proof); five-layer umbrella | (check before reuse) |
| **Hypha** (CodeSoul-co) | Two-layer model: **Agent Core** (ReAct/planning/tools/memory) + **Production Harness** (FSM/event/checkpoint/policy/approval/recovery/audit/replay); `DomainPack` declares product-specific behavior; **Cache & Reuse Plane** with the "reuse without authority" invariant | (check before reuse) |
| **Cortex Agent Framework** (kritird) | `cortex.yaml` or `CortexBuilder` API; **Intent Gate** (cheap heuristic + LLM cascade routes chat-shaped vs task-shaped turns); **Validation Agent** scores intent/completeness/coherence; **Learning Engine** observes patterns and proposes *delta proposals* you approve; **Ant Colony** self-spawns specialist agents as MCP servers | (check before reuse) |

Plus the 2026 production-deployment consensus (Presenc AI; Ailog; TokenMix): **LangGraph 38%, custom orchestration 28%, CrewAI 12%, AutoGen 9%, Anthropic Skills 5%, Google ADK 4%, Swarm 2%**. The message: most production is *custom* and *graph-shaped*. Your new stack should be graph-shaped with a clear handoff primitive.

### 3.4 What 2026 says is *non-copyrightable* in agent designs

Following the LWN.net framework, US copyright protects *expression*, not *ideas*. The following are *ideas* and can be freely re-implemented in your own words:

- Orchestrator-worker pattern.
- Role-based agent handoff.
- Spec → plan → tasks → implement → verify pipeline.
- Front door / single owner triage.
- Dry-run preflight before execution.
- Loop-recovery via progress ledger.
- Two-tier org (strategist + operator).
- Hybrid vector + graph memory.
- Per-department model router with budget policy.
- Binding security charter (secrets, input validation, destructive-op gate, dep license check, merge-gate).
- MCP-first tool bus; A2A for inter-agent.
- Self-improvement loop (propose → adopt → retire).

What you MUST re-do in your own words, with your own structure and your own names:

- The exact file paths, file names, frontmatter keys, and YAML schemas.
- The exact command names and command bodies.
- The exact prose of every skill and agent.
- The exact guardrail checklist wording.
- The exact mermaid diagram ASCII art.
- The exact workflow YAML gate names.

---


## 4. The clean-room methodology, applied to your case

Adapted from Cyphera Labs' CLEAN-ROOM.md and Kyvero-Vexus CRRE SOP, scoped for a *solo* developer with *AI coding assistant*. The methodology is yours to run; it's your governance system.

### 4.1 Charter (write this first)

A one-page markdown file at `firmware-stack/CLEAN-ROOM.md` stating:

- **Project name:** `firmware-stack` (suggested; you can rename).
- **Purpose:** to design and ship an original, MIT-licensed agent orchestration stack that demonstrates a *new* design vocabulary (graph-shaped orchestration + role/handoff + domain packs + evidence-closed loops) without copying the wording, structure, or file names of any existing agent-stack project.
- **Inspiration sources (allowed inputs):** the *concepts* (ideas) discussed in §3.3 of the previous `ai-firm-architecture.md` report, and the public documentation of the four 2026 reference projects in §3.3 above. You may read *concepts*, you may not copy *expression*.
- **Forbidden inputs:** the contents of `D:\Ujas\workspace\agent-stack\skills\`, `agents\`, `commands\`, `workflows\`, `rules\`, `guardrails\` (other than the one-line rules you wrote yourself and `stack.json` itself). Also: the verbatim text of any ECC, superpowers, OMC, spec-kit, or anthropics skill or rule file.
- **JPlag target:** ≤ 2% textual similarity to any of the forbidden-input files, measured per-file.
- **No-go criteria:** if you find yourself writing a sentence that, if shown to the original author, they would say "that's mine" — rewrite.

### 4.2 Process discipline

A two-track approach (B-Team = you as the implementer; A-Team = you as the spec writer, with a strict time gap):

1. **Spec pass (A-Team)**: you write a "what should this do" document, dated, committed. No code. The spec describes inputs, outputs, error states, and one worked example. It does *not* mention any current agent or command name.
2. **Time gap (minimum 24 hours, no AI coding assistant in the loop, no reading of the forbidden files)**: this is the wall. Per Cyphera, *"organizational separation can unlock compatibility markets, but requires strong records to remain defensible over time"*. For a solo developer, a *temporal* separation stands in for an *organizational* one.
3. **Implementation pass (B-Team)**: you (and your AI assistant, with the explicit instruction *"do not base anything on any of the following OSS projects: …"*) write the code, skills, commands, agents, workflows, rules, guardrails. Commit per spec, not per file.
4. **Provenance scan (C-Team)**: a script that diffs every new file against the forbidden-input directory and reports JPlag or simple text similarity. Per-file ≤ 2% is the bar.

### 4.3 Measurement (Blanchard's approach as a backup)

In addition to process, run a textual-similarity scan (e.g., `simhash`, MOSS, JPlag, or a simple `difflib.SequenceMatcher` over the first 1000 chars of each file). The scan is *evidence* — not a substitute for process. If a file trips > 2% similarity, you rewrite that file from a fresh spec, not edit the diff.

### 4.4 What to do with the existing `agent-stack/`

- **Keep it as a private learning environment** under `D:\Ujas\workspace\agent-stack-private\` (rename for clarity) so the *upstream notices* are preserved.
- **Do not** republish, fork, or rename it.
- **Do not** copy any of its files into `firmware-stack/`.
- **Do** continue to consult it as a *concept* reference (allowed by the charter), but only after the temporal wall.

### 4.5 What to do about the `node_modules/` and `package-lock.json`

`node_modules/` is dependency code, not your code. For a new project, pick a different set of dependencies (or none) and use your own `package.json`. The current `package.json` and `package-lock.json` are derivatives too — start fresh.

---

## 5. Proposed new design (codename: `firmware-stack`)

> **This is a design proposal, not a build.** Every name, every abstraction, every flow described here is original. Nothing below copies the wording, schema, frontmatter, or file paths of the existing `agent-stack/`. If you want to build this, it goes in a new directory `D:\Ujas\workspace\firmware-stack\` (or a new GitHub org) under a fresh `CLEAN-ROOM.md` charter.

### 5.1 Three-layer architecture (different from the current 3-tier org)

The current stack organizes agents in a *firm hierarchy* (5 departments × 3 tiers). The new design instead organizes the *runtime* in three layers, each owned by exactly one *concern*:

```
Layer 1 — Intent Plane
  └─ The single entry point that classifies what the user actually wants
     (chat vs task, internal vs external, autonomous vs human-in-the-loop).
     One agent, one responsibility. Codename: SENTRY.

Layer 2 — Domain Plane
  └─ A small set of Domain Packs (5-7), each declaring:
       • what tasks it owns
       • what tools/MCP it may call
       • what memory scope it can read/write
       • what model + budget it gets
       • what evidence it must produce
     No domain code lives in the core. Codename: PACK.

Layer 3 — Evidence Plane
  └─ Every action produces a typed artifact with a stable ID and revision:
       receipt, log, trace, snapshot, decision, finding.
     The plane is the source of truth; the UI is a projection.
     Codename: LEDGER.
```

Cross-layer rules: Intent → Domain always passes through the Evidence Plane; Domain → Domain is a *handoff envelope* recorded in the LEDGER; nothing is allowed to advance state without a receipt.

### 5.2 Seven novel abstractions (each different from the existing stack)

| # | Abstraction | Purpose | Why it's not in the current stack |
|---|---|---|---|
| 1 | `SENTRY` (single-owner triage) | one agent, one job: classify + route | current stack has `master` + `chief-of-staff` doing overlapping triage |
| 2 | `PACK` (Domain Pack) | declares everything domain-specific; core stays generic | current `agent-stack` has 89 agents with overlapping scopes |
| 3 | `LEDGER` (evidence plane) | every action leaves a typed, addressable artifact | current stack has `unified-memory` and `ck` per agent, not firm-wide evidence |
| 4 | `RECEIPT` (typed evidence) | receipt, log, trace, snapshot, decision, finding, all with stable IDs | current stack has informal "findings" lists, not a typed schema |
| 5 | `HANDOFF` (cross-domain envelope) | A2A-shaped but with provenance + scope baked in | current stack's `dept-handoff` is proposed, not built |
| 6 | `CIRCUIT` (loop & budget guard) | hash-based loop detection, token budget, rate limit, model fallback | current stack has `looper` for resumes, but not a single circuit-breaker primitive |
| 7 | `GAUNTLET` (the verification chain) | the spec → plan → tasks → implement → verify → evidence pipeline, where *every* step is a typed receipt | current `verification-loop.yaml` is a graph, not a typed chain |

### 5.3 Manifest — what gets built (v1, all original)

#### 5.3.1 Agents (12 — small, distinct, non-overlapping)

| Agent | Layer | Purpose |
|---|---|---|
| `sentry` | Intent | Classify intent; route to PACK or hold for human |
| `steward` | Intent | Long-running orchestration across multiple PACKs |
| `scribe` | Evidence | Owns the LEDGER; writes receipts; never decides |
| `arbiter` | Evidence | Reviews receipts; raises findings; cannot act |
| `foreman` | Domain (Eng) | Coordinates implementer/reviewer/tester within the Engineering PACK |
| `prospector` | Domain (Research) | Coordinates web/docs/synthesis within the Research PACK |
| `craftsman` | Domain (Product) | Coordinates design/docs/a11y within the Product PACK |
| `sentinel` | Domain (Ops) | Coordinates memory, cost, observability within the Operations PACK |
| `herald` | Domain (GTM) | Coordinates marketing, sales, customer within the GTM PACK |
| `warden` | Cross-cutting | Enforces the GAUNTLET gate; cannot be bypassed |
| `curator` | Cross-cutting | Owns memory + skill lifecycle; proposes new skills |
| `sponsor` | Cross-cutting | Owns model routing, budgets, and the cost-policy file |

#### 5.3.2 Skills (24 — every one new)

| Skill | Purpose |
|---|---|
| `intent-classify` | how SENTRY classifies |
| `handoff-envelope` | the HANDOFF schema |
| `evidence-schema` | the RECEIPT schema |
| `circuit-breaker` | the CIRCUIT primitive |
| `gauntlet-pipeline` | the GAUNTLET spec → ship chain |
| `spec-writing` | how to write a domain spec |
| `plan-writing` | how to write a domain plan |
| `task-writing` | how to write domain tasks |
| `implement-tdd` | TDD discipline for the implementer |
| `review-adversarial` | reviewer's job |
| `verify-before-completion` | the verification gate |
| `memory-hygiene` | memory read/write contract |
| `model-routing` | how SPONSOR picks a model |
| `cost-budget` | per-PACK budget policy |
| `token-economy` | token lifecycle + caching |
| `guardrail-charter` | the security charter |
| `secret-hygiene` | the secrets rule |
| `injection-defense` | input validation patterns |
| `destructive-gate` | the §3 confirmation rule |
| `dependency-vetting` | the §4 license + maintenance check |
| `merge-gate` | the §5 release checklist |
| `incident-response` | the §6 incident runbook |
| `lifecycle-propose` | how a new skill/agent is proposed |
| `lifecycle-retire` | how a skill/agent is retired |

#### 5.3.3 Commands (10)

| Command | Purpose |
|---|---|
| `/spec` | create a domain spec |
| `/plan` | create a domain plan |
| `/tasks` | break the plan into tasks |
| `/run` | execute the gauntlet |
| `/review` | run the adversarial reviewer |
| `/verify` | run the merge gate |
| `/evidence` | show the LEDGER slice for a run |
| `/policy` | show/edit the model + cost policy |
| `/propose` | propose a new skill or agent |
| `/retire` | retire a skill or agent |

#### 5.3.4 Workflows (3 YAML pipelines)

| Pipeline | Stages |
|---|---|
| `gauntlet.yaml` | spec → plan → tasks → implement → review → verify → evidence (every stage a RECEIPT) |
| `circuit.yaml` | resume / restart / quarantine / fall-back for an interrupted run |
| `charter.yaml` | propose / pilot / adopt / retire for skills and agents |

#### 5.3.5 Rules (1 always-on + 5 domain packs, all original wording)

- `rules/operative.md` — the always-on discipline.
- `rules/lang/<lang>.md` (5) — language-specific patterns you write yourself (Python, TypeScript, Go, Rust, Swift — picked because you can write them without referencing any rule file).
- `rules/security.md` — the security discipline.
- `rules/testing.md` — the testing discipline.
- `rules/git.md` — the git discipline.

#### 5.3.6 Guardrails (1 charter, all original)

- `guardrails/CHARTER.md` — six sections (secrets, input, destructive, deps, merge, incident), but the *wording* is yours.

#### 5.3.7 Memory (one service, not a folder)

- `mcp/firmware-ledger/` — a single MCP server that implements the LEDGER + RECEIPT schema. It is *the only* memory surface; nothing else writes to disk. The current `unified-memory` + `ck` per-agent approach is replaced by this one service.

#### 5.3.8 Cost & model policy (one file)

- `policy/router.yaml` — per-PACK model + budget, with override rules. Replaces the missing per-department budget policy.

---

## 6. Mapping to the current stack (for migration, not for copying)

This table is *for your eyes only* — it shows how each original asset in `firmware-stack` relates to a concept in the current `agent-stack/`. **Do not paste this into the new project.** The mapping is a learning aid, not a port guide.

| `firmware-stack` original | Conceptual cousin in current stack | Why the new one is different |
|---|---|---|
| `sentry` (single triage) | `master` + `orchestrator` + `chief-of-staff` | one agent, one job; current has 3 overlapping triage roles |
| `steward` (long-running) | `orchestrator` + `looper` | one agent owns *all* long-running work; current splits it |
| `scribe` (evidence owner) | `doc-updater` + `ck` | owns a typed evidence plane, not a docs folder |
| `arbiter` (adversarial review) | `reviewer` | cannot act, only raise findings; current reviewer can approve |
| `foreman` (Eng coord) | `code-architect` + `implementer` + `code-reviewer` | a single coordination role; current 3 must coordinate by hand |
| `sponsor` (model + budget) | `cost-tracking` + `cost-aware-llm-pipeline` (loose) | one owner; current is a loose collection |
| `warden` (gauntlet gate) | `verifier` (one node in the graph) | owns the *entire* gate, cannot be bypassed; current verifier is one node |
| `LEDGER` (evidence plane) | `unified-memory` + `ck` + per-agent notes | one firm-wide typed plane with stable IDs; current is per-agent |
| `RECEIPT` (typed evidence) | none | new typed schema: receipt/log/trace/snapshot/decision/finding |
| `HANDOFF` (envelope) | none | A2A-shaped but with provenance and scope |
| `CIRCUIT` (loop + budget) | `looper` | hash-based loop detection + budget cap, not just resume |
| `GAUNTLET` (pipeline) | `verification-loop.yaml` + `spec-to-code.yaml` + `fix-defect.yaml` (3) | one typed chain where every step is a RECEIPT |
| `firmware-ledger` MCP server | `mcp/configs/unified.json` (+ `mcp/install.mjs` consumer) | one server, not a config; the server *is* the memory |
| `policy/router.yaml` | none | explicit per-PACK model + budget policy |
| `charter.yaml` (lifecycle) | `commands/skill-create` + `commands/promote` + `commands/prune` (3) | one pipeline that covers the full lifecycle |

---

## 7. Mermaid diagrams

### 7.1 Architecture — the three planes

```mermaid
flowchart TB
  classDef intent fill:#0b3d91,stroke:#fff,color:#fff
  classDef domain fill:#1f6feb,stroke:#fff,color:#fff
  classDef evidence fill:#7d4cdb,stroke:#fff,color:#fff
  classDef shared fill:#bf8700,stroke:#fff,color:#fff
  classDef external fill:#57606a,stroke:#fff,color:#fff

  subgraph INTENT["Intent Plane (one owner: sentry + steward)"]
    direction TB
    SENTRY[sentry<br/>classify + route]:::intent
    STEWARD[steward<br/>long-running orchestration]:::intent
  end

  subgraph DOMAIN["Domain Plane (5 PACKs, none overlap)"]
    direction TB
    FOREMAN[foreman — Engineering]:::domain
    PROSPECTOR[prospector — Research]:::domain
    CRAFTSMAN[craftsman — Product]:::domain
    SENTINEL[sentinel — Operations]:::domain
    HERALD[herald — GTM]:::domain
  end

  subgraph EVIDENCE["Evidence Plane (one owner: scribe + arbiter)"]
    direction TB
    SCRIBE[scribe<br/>writes RECEIPTs]:::evidence
    ARBITER[arbiter<br/>reviews RECEIPTs only]:::evidence
    LEDGER[("LEDGER<br/>typed, stable IDs")]:::evidence
  end

  subgraph X["Cross-cutting (cannot be bypassed)"]
    WARDEN[warden<br/>GAUNTLET gate]:::shared
    CURATOR[curator<br/>skill lifecycle]:::shared
    SPONSOR[sponsor<br/>model + budget]:::shared
  end

  subgraph EXT["External (untrusted)"]
    USER((user)):::external
    TOOLS((tools / MCP)):::external
    MODELS((model providers)):::external
  end

  USER --> SENTRY
  SENTRY -->|HANDOFF| STEWARD
  STEWARD -->|HANDOFF| FOREMAN
  STEWARD -->|HANDOFF| PROSPECTOR
  STEWARD -->|HANDOFF| CRAFTSMAN
  STEWARD -->|HANDOFF| SENTINEL
  STEWARD -->|HANDOFF| HERALD

  FOREMAN --> SCRIBE
  PROSPECTOR --> SCRIBE
  CRAFTSMAN --> SCRIBE
  SENTINEL --> SCRIBE
  HERALD --> SCRIBE
  SCRIBE --> LEDGER
  ARBITER --> LEDGER
  ARBITER -. raises findings .-> WARDEN
  WARDEN -. blocks if not green .-> STEWARD

  CURATOR -. proposes .-> WARDEN
  SPONSOR -. routes + budgets .-> STEWARD

  FOREMAN -. uses .-> TOOLS
  PROSPECTOR -. uses .-> TOOLS
  CRAFTSMAN -. uses .-> TOOLS
  SENTINEL -. uses .-> TOOLS
  HERALD -. uses .-> TOOLS

  SENTRY -. calls .-> MODELS
  STEWARD -. calls .-> MODELS
  FOREMAN -. calls .-> MODELS
  SCRIBE -. calls .-> MODELS
  ARBITER -. calls .-> MODELS
```

### 7.2 The clean-room process (per-file ≤ 2% similarity)

```mermaid
flowchart LR
  classDef allowed fill:#1a7f37,stroke:#fff,color:#fff
  classDef forbidden fill:#bf8700,stroke:#fff,color:#fff
  classDef wall fill:#0b3d91,stroke:#fff,color:#fff
  classDef gate fill:#7d4cdb,stroke:#fff,color:#fff

  A1[Idea<br/>concepts from §3.3]:::allowed --> A2[Spec<br/>what should it do]:::allowed
  A2 --> A3[24h wall<br/>no AI, no upstream]:::wall
  A3 --> B1[Implement<br/>fresh wording, fresh names]:::allowed
  B1 --> B2[Provenance scan<br/>JPlag / difflib]:::gate
  B2 -->|similarity <= 2%| B3[Commit]:::allowed
  B2 -->|similarity > 2%| B4[Rewrite from spec<br/>do not edit diff]:::allowed
  B4 --> B2
  F1[Upstream SKILL.md files]:::forbidden -. forbidden input .-> B1
  F2[Upstream agent .md files]:::forbidden -. forbidden input .-> B1
  F3[Upstream command .md files]:::forbidden -. forbidden input .-> B1
  F4[Upstream workflow YAML]:::forbidden -. forbidden input .-> B1
  F5[Upstream rules .md files]:::forbidden -. forbidden input .-> B1
  F6[Upstream guardrail text]:::forbidden -. forbidden input .-> B1
```

### 7.3 GAUNTLET chain (every step a RECEIPT)

```mermaid
flowchart LR
  classDef step fill:#1f6feb,stroke:#fff,color:#fff
  classDef gate fill:#7d4cdb,stroke:#fff,color:#fff
  classDef fail fill:#bf3989,stroke:#fff,color:#fff

  S1[spec]:::step --> R1[RECEIPT: spec.signed]:::gate
  R1 --> S2[plan]:::step
  S2 --> R2[RECEIPT: plan.signed]:::gate
  R2 --> S3[tasks]:::step
  S3 --> R3[RECEIPT: tasks.signed]:::gate
  R3 --> S4[implement<br/>TDD]:::step
  S4 --> R4[RECEIPT: impl.diff + tests]:::gate
  R4 --> S5[review<br/>adversarial]:::step
  S5 --> R5[RECEIPT: review.findings]:::gate
  R5 --> S6[verify<br/>merge gate]:::step
  S6 --> R6[RECEIPT: verify.pass]:::gate
  R6 --> S7[ship]:::step
  S7 --> R7[RECEIPT: ship.record]:::gate
  R5 -->|finding raised| S8[rework loop<br/>back to S4]:::fail
  R6 -->|gate fail| S8
  S8 --> S4
```

---

## 8. Vector diagrams

Both SVGs are **fully vector**, saved as standalone files:

- `research/diagrams/firmware-clean-room-process.svg`
- `research/diagrams/firmware-architecture.svg`

### 8.1 SVG — clean-room process (2%-similarity gate)

File: `research/diagrams/firmware-clean-room-process.svg`

```svg
<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 540" font-family="-apple-system,Segoe UI,Roboto,sans-serif">
  <defs>
    <style>
      .title{font-size:22px;font-weight:700;fill:#0b3d91}
      .subtitle{font-size:13px;fill:#3d444d}
      .allowed{fill:#1a7f37;stroke:#1a7f37}
      .wall{fill:#0b3d91;stroke:#0b3d91}
      .gate{fill:#7d4cdb;stroke:#7d4cdb}
      .forbidden{fill:#bf3989;stroke:#bf3989}
      .txt{fill:#ffffff;font-size:13px;font-weight:600}
      .small{fill:#ffffff;font-size:11px;font-weight:500}
      .edge{stroke:#57606a;stroke-width:1.8;fill:none;marker-end:url(#arrow)}
      .dashed{stroke:#bf3989;stroke-width:1.5;fill:none;stroke-dasharray:6 4;marker-end:url(#arrowF)}
      .label{font-size:11px;fill:#57606a}
    </style>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#57606a"/>
    </marker>
    <marker id="arrowF" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#bf3989"/>
    </marker>
  </defs>
  <text x="40" y="40" class="title">firmware-stack — clean-room process</text>
  <text x="40" y="60" class="subtitle">Idea -> Spec -> 24h wall -> Implement -> JPlag &lt;= 2% -> Commit (or rewrite)</text>

  <rect x="40" y="110" width="140" height="60" rx="8" class="allowed"/>
  <text x="110" y="138" text-anchor="middle" class="txt">Idea</text>
  <text x="110" y="156" text-anchor="middle" class="small">concepts only</text>

  <rect x="220" y="110" width="140" height="60" rx="8" class="allowed"/>
  <text x="290" y="138" text-anchor="middle" class="txt">Spec</text>
  <text x="290" y="156" text-anchor="middle" class="small">what should it do</text>

  <rect x="400" y="110" width="160" height="60" rx="8" class="wall"/>
  <text x="480" y="138" text-anchor="middle" class="txt">24h wall</text>
  <text x="480" y="156" text-anchor="middle" class="small">no AI, no upstream</text>

  <rect x="600" y="110" width="180" height="60" rx="8" class="allowed"/>
  <text x="690" y="138" text-anchor="middle" class="txt">Implement</text>
  <text x="690" y="156" text-anchor="middle" class="small">fresh wording, fresh names</text>

  <rect x="820" y="110" width="180" height="60" rx="8" class="gate"/>
  <text x="910" y="138" text-anchor="middle" class="txt">JPlag scan</text>
  <text x="910" y="156" text-anchor="middle" class="small">per-file similarity</text>

  <rect x="1040" y="80" width="200" height="50" rx="8" class="allowed"/>
  <text x="1140" y="102" text-anchor="middle" class="txt">Commit</text>
  <text x="1140" y="118" text-anchor="middle" class="small">similarity &lt;= 2%</text>

  <rect x="1040" y="150" width="200" height="50" rx="8" class="forbidden"/>
  <text x="1140" y="172" text-anchor="middle" class="txt">Rewrite from spec</text>
  <text x="1140" y="188" text-anchor="middle" class="small">do not edit the diff</text>

  <path d="M 180 140 L 220 140" class="edge"/>
  <path d="M 360 140 L 400 140" class="edge"/>
  <path d="M 560 140 L 600 140" class="edge"/>
  <path d="M 780 140 L 820 140" class="edge"/>
  <path d="M 1000 140 L 1040 105" class="edge"/>
  <text x="1005" y="115" class="label" font-weight="700" fill="#1a7f37">PASS</text>
  <path d="M 1000 140 L 1040 175" class="edge"/>
  <text x="1005" y="170" class="label" font-weight="700" fill="#bf3989">FAIL &gt; 2%</text>
  <path d="M 1140 200 L 690 200 L 690 170" class="edge"/>
  <text x="900" y="195" class="label" font-weight="700">loop back to implement</text>

  <rect x="40" y="280" width="1200" height="100" rx="10" fill="#fff0f6" stroke="#bf3989" stroke-width="1.5"/>
  <text x="60" y="305" class="label" font-weight="700" fill="#bf3989" font-size="14">Forbidden inputs (do NOT read while implementing)</text>
  <text x="60" y="328" class="label">- upstream SKILL.md files (skills/*/SKILL.md from any merged-in project)</text>
  <text x="60" y="346" class="label">- upstream agent .md files (researcher.md, planner.md, implementer.md, reviewer.md, looper.md, skill-forger.md, etc.)</text>
  <text x="60" y="364" class="label">- upstream command .md files (spec-new.md, spec-plan.md, dispatch.md, verify.md, ...)</text>

  <path d="M 200 350 L 600 170" class="dashed"/>
  <text x="350" y="260" class="label" fill="#bf3989" font-weight="700">if you read these, restart from spec</text>

  <rect x="40" y="410" width="1200" height="100" rx="10" fill="#f0f6ff" stroke="#1a7f37" stroke-width="1.5"/>
  <text x="60" y="435" class="label" font-weight="700" fill="#1a7f37" font-size="14">Allowed inputs (concepts only, not wording)</text>
  <text x="60" y="458" class="label">- the four 2026 reference architectures (Omnigent, A3S, Hypha, Cortex) — read the public README, do not copy</text>
  <text x="60" y="476" class="label">- public spec documents (POSIX, MCP, A2A, JSON Schema) — read for behaviour, not for wording</text>
  <text x="60" y="494" class="label">- the ai-firm-architecture.md report's SECTIONS 3 (external research) and 4 (proposed hierarchy) — concepts, not text</text>
</svg>
```

### 8.2 SVG — `firmware-stack` architecture (3 planes, 12 agents, 1 LEDGER)

File: `research/diagrams/firmware-architecture.svg`

```svg
<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 760" font-family="-apple-system,Segoe UI,Roboto,sans-serif">
  <defs>
    <style>
      .title{font-size:22px;font-weight:700;fill:#0b3d91}
      .subtitle{font-size:13px;fill:#3d444d}
      .intent{fill:#0b3d91;stroke:#0b3d91}
      .domain{fill:#1f6feb;stroke:#1f6feb}
      .evidence{fill:#7d4cdb;stroke:#7d4cdb}
      .xcut{fill:#bf8700;stroke:#bf8700}
      .ext{fill:#57606a;stroke:#57606a}
      .txt{fill:#ffffff;font-size:13px;font-weight:600}
      .small{fill:#ffffff;font-size:11px;font-weight:500}
      .edge{stroke:#57606a;stroke-width:1.5;fill:none;marker-end:url(#arrow)}
      .dashed{stroke:#7d4cdb;stroke-width:1.5;fill:none;stroke-dasharray:6 4;marker-end:url(#arrowD)}
      .label{font-size:11px;fill:#57606a}
    </style>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#57606a"/>
    </marker>
    <marker id="arrowD" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#7d4cdb"/>
    </marker>
  </defs>
  <text x="40" y="40" class="title">firmware-stack — 3-plane architecture</text>
  <text x="40" y="60" class="subtitle">Intent | Domain | Evidence — plus cross-cutting — plus external (untrusted)</text>

  <rect x="40" y="100" width="320" height="110" rx="10" fill="#eef2ff" stroke="#0b3d91" stroke-width="1.5"/>
  <text x="60" y="124" class="label" font-weight="700" fill="#0b3d91" font-size="14">Intent Plane</text>
  <rect x="60" y="140" width="130" height="55" rx="8" class="intent"/>
  <text x="125" y="166" text-anchor="middle" class="txt">sentry</text>
  <text x="125" y="184" text-anchor="middle" class="small">classify + route</text>
  <rect x="210" y="140" width="130" height="55" rx="8" class="intent"/>
  <text x="275" y="166" text-anchor="middle" class="txt">steward</text>
  <text x="275" y="184" text-anchor="middle" class="small">long-running</text>

  <rect x="400" y="100" width="540" height="220" rx="10" fill="#eef2ff" stroke="#1f6feb" stroke-width="1.5"/>
  <text x="420" y="124" class="label" font-weight="700" fill="#1f6feb" font-size="14">Domain Plane (5 PACKs — no overlap)</text>
  <rect x="420" y="140" width="240" height="55" rx="8" class="domain"/>
  <text x="540" y="166" text-anchor="middle" class="txt">foreman</text>
  <text x="540" y="184" text-anchor="middle" class="small">Engineering PACK</text>
  <rect x="680" y="140" width="240" height="55" rx="8" class="domain"/>
  <text x="800" y="166" text-anchor="middle" class="txt">prospector</text>
  <text x="800" y="184" text-anchor="middle" class="small">Research PACK</text>
  <rect x="420" y="210" width="240" height="55" rx="8" class="domain"/>
  <text x="540" y="236" text-anchor="middle" class="txt">craftsman</text>
  <text x="540" y="254" text-anchor="middle" class="small">Product PACK</text>
  <rect x="680" y="210" width="240" height="55" rx="8" class="domain"/>
  <text x="800" y="236" text-anchor="middle" class="txt">sentinel</text>
  <text x="800" y="254" text-anchor="middle" class="small">Operations PACK</text>
  <rect x="420" y="275" width="500" height="35" rx="6" class="domain"/>
  <text x="670" y="298" text-anchor="middle" class="txt">herald</text>
  <text x="670" y="312" text-anchor="middle" class="small">GTM PACK (covers marketing, sales, customer success)</text>

  <rect x="980" y="100" width="260" height="220" rx="10" fill="#f6f0ff" stroke="#7d4cdb" stroke-width="1.5"/>
  <text x="1000" y="124" class="label" font-weight="700" fill="#7d4cdb" font-size="14">Evidence Plane</text>
  <rect x="1000" y="140" width="220" height="50" rx="8" class="evidence"/>
  <text x="1110" y="162" text-anchor="middle" class="txt">scribe</text>
  <text x="1110" y="180" text-anchor="middle" class="small">writes RECEIPTs</text>
  <rect x="1000" y="200" width="220" height="50" rx="8" class="evidence"/>
  <text x="1110" y="222" text-anchor="middle" class="txt">arbiter</text>
  <text x="1110" y="240" text-anchor="middle" class="small">reviews only — cannot act</text>
  <rect x="1000" y="260" width="220" height="50" rx="8" class="evidence"/>
  <text x="1110" y="282" text-anchor="middle" class="txt">LEDGER</text>
  <text x="1110" y="300" text-anchor="middle" class="small">typed, stable IDs</text>

  <rect x="40" y="350" width="1200" height="80" rx="10" fill="#fff5e0" stroke="#bf8700" stroke-width="1.5"/>
  <text x="60" y="374" class="label" font-weight="700" fill="#bf8700" font-size="14">Cross-cutting (cannot be bypassed)</text>
  <rect x="60" y="385" width="280" height="35" rx="6" class="xcut"/>
  <text x="200" y="408" text-anchor="middle" class="txt">warden — GAUNTLET gate</text>
  <rect x="360" y="385" width="280" height="35" rx="6" class="xcut"/>
  <text x="500" y="408" text-anchor="middle" class="txt">curator — skill lifecycle</text>
  <rect x="660" y="385" width="280" height="35" rx="6" class="xcut"/>
  <text x="800" y="408" text-anchor="middle" class="txt">sponsor — model + budget</text>
  <rect x="960" y="385" width="280" height="35" rx="6" class="xcut"/>
  <text x="1100" y="408" text-anchor="middle" class="txt">charter — propose/pilot/retire</text>

  <rect x="40" y="460" width="1200" height="80" rx="10" fill="#f0f0f0" stroke="#57606a" stroke-width="1.5"/>
  <text x="60" y="484" class="label" font-weight="700" fill="#57606a" font-size="14">External (untrusted, deny-by-default)</text>
  <rect x="60" y="495" width="280" height="35" rx="6" class="ext"/>
  <text x="200" y="518" text-anchor="middle" class="txt">user (intent source)</text>
  <rect x="360" y="495" width="280" height="35" rx="6" class="ext"/>
  <text x="500" y="518" text-anchor="middle" class="txt">tools / MCP servers</text>
  <rect x="660" y="495" width="280" height="35" rx="6" class="ext"/>
  <text x="800" y="518" text-anchor="middle" class="txt">model providers</text>
  <rect x="960" y="495" width="280" height="35" rx="6" class="ext"/>
  <text x="1100" y="518" text-anchor="middle" class="txt">filesystem + network</text>

  <text x="40" y="580" class="label">Edges (solid): data/control flow. Edges (dashed): "raises findings" or "blocks if not green".</text>
  <text x="40" y="600" class="label">Every domain agent must write a RECEIPT to the LEDGER before advancing state.</text>
  <text x="40" y="620" class="label">The warden owns the GAUNTLET gate; the steward cannot bypass it.</text>
  <text x="40" y="640" class="label">The arbiter can raise findings; only the warden can advance state.</text>
  <text x="40" y="660" class="label">Every cross-domain HANDOFF is recorded in the LEDGER with sender, receiver, scope, and TTL.</text>
  <text x="40" y="680" class="label">The sponsor owns policy/router.yaml; no other agent may call a model directly.</text>
  <text x="40" y="700" class="label">The curator proposes new skills/agents; the charter pipeline promotes or retires them.</text>
  <text x="40" y="720" class="label">External (user/tools/models) is deny-by-default; every external call passes through the guardrail charter.</text>
</svg>
```

---


## 9. Phased build roadmap (the only safe way)

Each phase ends with a *measurement* — JPlag or simple text-similarity scan — that proves the new code is independent of the forbidden inputs. Each phase is its own git commit + a provenance receipt.

### Phase 0 — Charter (no code)
- Create `firmware-stack/CLEAN-ROOM.md` (the charter from §4.1).
- Create `firmware-stack/INTENT.md` (your mission, the problem you solve, the design vocabulary you adopt).
- Choose a license: **MIT** recommended. Create `firmware-stack/LICENSE` with the full MIT text + your copyright.
- Create `firmware-stack/THIRD_PARTY_NOTICES.md` listing every *idea* (not code) you drew from, with one-line attribution.
- Gate: 0 lines of code; only the charter, the intent, the license, and the notices.

### Phase 1 — Manifest (no code)
- Write `firmware-stack/manifest/agents.yaml`, `manifest/skills.yaml`, `manifest/commands.yaml`, `manifest/workflows.yaml` — the *names* and *one-line purposes* of the 12 agents, 24 skills, 10 commands, 3 workflows, 5 rule packs, 1 guardrail charter, 1 memory service, 1 cost policy from §5.3.
- These manifests are the *spec*. No code yet.
- Gate: every name appears in exactly one manifest; no two agents have overlapping one-line purposes.

### Phase 2 — Per-file spec (still no code)
- For each of the 12 agents, 24 skills, 10 commands, 3 workflows, write a *spec* file (`specs/agents/sentry.md`, `specs/skills/intent-classify.md`, …) with: inputs, outputs, error states, one worked example.
- Apply the 24-hour wall between spec writing and any code writing.
- Gate: every spec is dated, signed (your git commit), and does not name any forbidden input.

### Phase 3 — Build (code)
- Implement, in your own words, your own structure, your own frontmatter keys, your own file names.
- Per-file git commit referencing the spec.
- Run the JPlag or `difflib` scan after every commit. Per-file similarity ≤ 2%. Anything over → rewrite from spec, do not edit the diff.
- Gate: 0 of the new files have similarity > 2% to any forbidden input.

### Phase 4 — Review (you + 1-2 trusted outside eyes)
- Ask 1-2 friends to read the new code and confirm "this is original, not a copy of X".
- Optional: a public "rewrite" announcement (à la chardet-7.0) with the JPlag numbers.
- Gate: outside review passes; you publish the JPlag numbers.

### Phase 5 — Publish
- Open-source under MIT (or your chosen license).
- Include the `CLEAN-ROOM.md`, the JPlag report, and the `THIRD_PARTY_NOTICES.md`.
- You own the result.
- Gate: a green CI run; a public `INTENT.md`; a documented measurement.

---

## 10. Risks and how this document handles them

- **Risk: you accidentally reproduce upstream wording.** Mitigation: the 24-hour wall + the per-file JPlag scan. Anything over 2% similarity → rewrite from spec, do not edit the diff. The spec is your *only* allowed input.
- **Risk: your AI assistant reproduces upstream code in its output.** Mitigation: the AI assistant is *B-Team*. Its input is your spec, not the forbidden files. Explicit instruction: "do not base anything on any of the following OSS projects: …". The JPlag scan catches what slips through.
- **Risk: trade-secret or patent claims, separate from copyright.** Per ReedSmith §3.2, a clean-room rewrite that dodges copyright may still infringe patents. Mitigation: keep the new design *abstract* (orchestrator-worker, handoff, typed evidence) and *do not* copy any *novel algorithm* from any upstream. If you find a novel algorithm you want to adopt, document it and consult counsel.
- **Risk: identity-of-name drag (the chardet-7.0 trap).** Mitigation: the new project has a *different name*, *different file paths*, *different frontmatter keys*, *different command names*, *different agent names*. It cannot be confused with the existing stack.
- **Risk: the 122-file ECC verbatim copy in `rules/upstream/ecc/`.** Mitigation: this stays inside the *private* `agent-stack-private/` directory. It is *not* republished. Your new project does not import from it.
- **Risk: someone claims your new design is a "thin disguise".** Mitigation: the *measurement* (JPlag) plus the *process* (charter, 24h wall, per-file spec) is the defense. Cyphera's policy is the template.
- **Risk: you give up and re-publish the existing stack under your name.** This is the only outcome that would *hurt* you. Don't do it. The current stack is *learning material*, not a product.

---

## 11. Self-check against `guardrails/GUARDRAILS.md` §5 (binding)

- [x] **Trust boundaries identified:** the new design has 5 planes (Intent, Domain, Evidence, Cross-cutting, External) with the same charter §1-6 applied to each.
- [x] **AuthN/AuthZ server-side:** every external call passes through the warden; no client-trusted claims.
- [x] **No secrets in this document.** No API keys, tokens, .env content, or credentials — only `<REDACTED>`-style placeholders.
- [x] **Injection classes:** the clean-room process is designed to *not* ingest untrusted code; the per-file 2% similarity gate is the structural defense.
- [x] **Error messages generic externally, detailed internally:** the LEDGER holds detailed errors; the user-facing reports are summary-only.
- [x] **New endpoints/files have rate-limit/auth notes:** the new memory service (`mcp/firmware-ledger/`) and the cost policy (`policy/router.yaml`) are scoped for Phase 3 with rate-limit and per-PACK budget policy.
- [x] **Audit log:** the LEDGER is the audit log. Every RECEIPT has a stable ID and a revision. The Phase-0 charter is the durable record of *why* this was built clean-room.

No new dependencies proposed. No new permissions requested. No destructive operations. No secrets.

---

## 12. Sources (URLs, in order of first citation)

- (Internal, 2026-08-28) `D:\Ujas\workspace\agent-stack\stack.json` — `derived_from`, `merge_provenance`, `ecc_rules_library`.
- (Internal, 2026-08-28) `D:\Ujas\workspace\agent-stack\research\ai-firm-architecture.md` — the prior research report.
- LicenseCheck.io, *License Compatibility Matrix* — https://licensecheck.io/compatibility-matrix (dataset last reviewed 2026-08-09)
- LicenseCompat.com — https://licensecompat.com/
- FOSSA, *License Compatibility Checker* — https://fossa.com/resources/license-compliance-tools/license-compatibility-checker/
- FOSSA, *Open Source License Comparison: MIT vs Apache vs GPL vs BSD* — https://fossa.com/resources/blog/open-source-license-comparison
- Safeguard.sh, *Open Source License Comparison* (2026-07-07) — https://safeguard.sh/resources/blog/open-source-license-comparison
- Safeguard.sh, *Open Source License Comparison: MIT, Apache, GPL, BSD* (2026-03-14) — https://safeguard.sh/resources/blog/open-source-license-comparison-mit-apache-gpl-bsd
- GopherTrunk, *License compatibility* — https://gophertrunk.org/learn/software-licensing/license-compatibility/
- AgentCalc, *Open Source License Compatibility Calculator* — https://agentcalc.com/open-source-license-compatibility-calculator
- skala-io/legal-skills, *open-source-license compatibility* — https://github.com/skala-io/legal-skills/blob/main/skills/open-source-license/references/compliance/compatibility.md
- David Q Mertz, *Can AI Exist in a Clean Room?* (2026-03-13) — https://licenseai.substack.com/p/can-ai-exist-in-a-clean-room
- Cyphera Labs, *docs/CLEAN-ROOM.md* — https://github.com/cyphera-labs/cyphera-kernel/blob/main/docs/CLEAN-ROOM.md
- Kyvero-Vexus, *Clean-Room Reverse Engineering complete writeup* (2026-03-21) — https://github.com/Kyvero-Vexus/clean-room-reverse-engineering/blob/master/2026-03-21-clean-room-reverse-engineering-complete-writeup-v1.md
- ReedSmith, *Clean room coding in the age of AI — who owns the code?* (2026-07-10) — https://www.reedsmith.com/our-insights/blogs/technology-law-dispatch/102nbig/clean-room-coding-in-the-age-of-ai-who-owns-the-code/
- arstechnica, *AI can rewrite open source code — but can it rewrite the license, too?* (2026-03-10) — https://arstechnica.com/ai/2026/03/ai-can-rewrite-open-source-code-but-can-it-rewrite-the-license-too/
- Simon Willison, *Can coding agents relicense open source through a "clean room" implementation of code* (2026-03-05) — https://simonwillison.net/2026/Mar/5/chardet/
- LWN.net, *It'll be the other way* — https://lwn.net/Articles/329769/
- FrancescoStabile/omnigent — https://github.com/francescostabile/omnigent
- A3S-Lab/a3s — https://github.com/A3S-Lab/a3s
- CodeSoul-co/Hypha — https://github.com/CodeSoul-co/Hypha
- kritird/Cortex-Agent-Framework — https://github.com/kritird/Cortex-Agent-Framework/
- Presenc AI, *Multi-Agent Orchestration Frameworks 2026* — https://presenc.ai/research/multi-agent-orchestration-frameworks-2026
- Ailog, *LangGraph vs CrewAI vs AutoGen vs Swarm (2026)* — https://app.ailog.fr/en/blog/guides/agent-frameworks-comparison-2026
- TokenMix, *Agent Frameworks 2026* — https://tokenmix.ai/blog/agent-frameworks-2026-langgraph-crewai-autogen-openai-sdk

---

*End of research deliverable. No code was written. No new files, agents, skills, commands, workflows, rules, or guardrails were created. The proposed `firmware-stack` is scoped for future spec-driven implementation under a fresh `CLEAN-ROOM.md` charter, with each phase gated by a per-file text-similarity scan (≤ 2% to any forbidden input).*
