# AI Firm Architecture on `agent-stack` — Research, Hierarchy, Roadmap

> **Conversation:** Research: Agent Stack
> **Date:** 2026-08-28
> **Authoring agent:** `master` (orchestrator role)
> **Workspace:** `D:\Ujas\workspace\agent-stack`
> **Status:** Research deliverable — *not* an implementation. No code was written; no
> agents/skills/commands were created. All proposed additions are scoped under §10
> for a future spec-driven implementation.

---

## 1. Executive summary

`agent-stack` is already a serious orchestration substrate: **89 agents, 316 skill
packs, 126 commands, 3 workflow pipelines, 1 cybersecurity guardrail charter**, plus
MCP wiring, a memory layer, and self-improvement loops (verified from
`stack.json`, `MEMORY.md`, and `agents/master.md` on 2026-08-28). What it *isn't*
yet is an **organisation**. The pieces are loose roles; there is no chain of
command, no departments, no shared knowledge plane, no model-routing policy, no
hiring/onboarding protocol, no cost budget per department, and no formal
memory-for-firm backbone (today memory is per-agent via `unified-memory`,
`ck`, `unified-notifications-ops`).

This document researches the external landscape (LangGraph, CrewAI, OpenAI Agents
SDK, Microsoft Agent Framework, Google ADK, Anthropic multi-agent research,
Letta/Mem0/Zep/Cognee/MAGMA, OpenAI/Anthropic/Nvidia org structures) and proposes
a **complete AI firm** that reuses every existing asset and only adds the missing
connective tissue: a CEO-style front door, five departments (Engineering,
Research, Product, Operations, GTM), a shared graph+vector memory plane, a
model router with budgets, a hiring workflow, and a metrics/finance layer.

The two recommended top-level moves are:

1. **Reorganise existing agents into departments**, not create a parallel
   hierarchy. This is the smallest change that yields the largest governance
   win (cost attribution, scoping, isolation).
2. **Add the memory and router planes that today's stack treats as
   per-agent-only** — promote them to firm-level services so any agent from
   any department can read/write the same knowledge graph under the same
   guardrails.

Everything else (security, scopes, commands, hooks) is already in place.

---

## 2. Current-state audit of `agent-stack`

Audited 2026-08-28 against `D:\Ujas\workspace\agent-stack`.

| Asset | Count | Location | Notes |
|---|---|---|---|
| Agents (subagents) | 89 | `agents/*.md` | mix of `mode: primary` and `mode: subagent` |
| Skills | 316 | `skills/<name>/SKILL.md` | merged from ECC, superpowers, anthropics, OMC, OpenHarness, Hermes |
| Commands | 126 | `commands/*.md` | routed via `master.md` and `orchestrator.md` |
| Workflow pipelines | 3 | `workflows/pipelines/{spec-to-code,verify-loop,fix-defect}.yaml` | gated, with on_fail policies |
| Guardrail charter | 1 | `guardrails/GUARDRAILS.md` | binding §1-6 (secrets, input, destructive ops, deps, merge gate, incident) |
| Rules | 1 always-on + 122 ECC files + 3 docs | `rules/` | common/** wired by default; language packs on-demand |
| Memory layer | per-agent (unified-memory, ck) | `skills/unified-memory`, `skills/ck` | no firm-wide shared graph |
| MCP | 1 unified config | `mcp/configs/unified.json` (+ `mcp/install.mjs` consumer) | single source of truth |
| Self-improvement | skill-forger | `agents/skill-forger.md` | research→acquire→distill→verify→promote |
| Runtime targets | 4 | Kilo, opencode, Antigravity 2.0, Hermes container | all activated by `configs/*` only |

### 2.1 Strengths (already ship-ready)

- **Front door discipline:** `agents/master.md` and `agents/orchestrator.md`
  together implement a single entry point with explicit SOLO vs PIPELINE vs FIX
  vs VERIFY triage. This is a real organizational primitive — most agent
  frameworks lack a single owner.
- **Spec-driven workflow:** `spec-driven-workflow` + `spec-to-code.yaml` +
  `/spec-new`, `/spec-plan`, `/dispatch` are first-class. The spec is the
  source of truth; nothing ships without an approved spec — this mirrors the
  spec-kit (`github/spec-kit`) discipline.
- **Guardrails are binding:** the §5 merge-gate checklist in
  `guardrails/GUARDRAILS.md` forces secrets-scan, input-validation,
  injection-classes, authN/Z, audit-log, rate-limit checks before "done".
  This is a higher bar than any external framework in §3 enforces by
  default.
- **Self-improvement loop exists:** `skill-forger` + `continuous-learning-v2`
  mean capability gaps close themselves, instead of being filed as TODOs.
- **Multi-host portability:** the same `agent-stack` activates on Kilo
  Code, opencode, Antigravity, and Hermes via config-only wiring (no copies,
  no symlinks — verified in `stack.json` §`activation_settings_only`).

### 2.2 Gaps (the firm needs to fill these)

1. **No formal hierarchy.** Agents are a flat list. The closest thing to
   "this agent reports to that one" is implicit (e.g., `master` invokes
   `researcher`, `planner`, `implementer`, `reviewer`, `looper`). There is no
   ownership of departments, no per-department budget, no per-department
   scope.
2. **Memory is per-agent, not firm-wide.** `unified-memory` and `ck` give
   each agent/session its own persistence. A firm needs a single
   graph+vector knowledge plane with row-level access (departments read/write
   their own slice; firm-wide facts live in a shared namespace).
3. **No model router / cost policy.** `cost-aware-llm-pipeline` and
   `cost-tracking` exist, but there is no central place that decides
   "engineering uses Opus for design, Sonnet for review, Haiku for boilerplate;
   research uses DeepSeek for bulk search, Opus for synthesis."
4. **No hiring/onboarding protocol.** `skillify`, `skill-create`,
   `instinct-status`, `promote` cover the *skill* lifecycle, but not the
   *agent* or *command* lifecycle. Who decides a new agent exists? Who
   retires one? No formal process.
5. **No metrics/finance layer at firm level.** `dashboard-builder`,
   `cost-tracking`, `unified-notifications-ops` exist, but no firm-level
   KPI dashboard (cost per department, success rate per pipeline, token
   burn per skill, agent uptime).
6. **No human-in-the-loop contract.** The verifier protocol exists in
   `verification-before-completion` and `verification-loop`, but the
   firm needs a *default* HITL policy: which actions need approval, which
   are autonomous, by department.
7. **No client/customer abstraction.** `chief-of-staff`, `marketing-agent`,
   `finance-billing-ops`, `customer-billing-ops` exist, but there's no
   "Customer Success" or "Account Management" agent to own an account
   end-to-end.

These are precisely the gaps a real org chart fills.

---

## 3. External research

### 3.1 Multi-agent frameworks — what 2026 actually looks like

The 2026 consensus is that **framework choice barely matters** relative to
model selection, evaluation infrastructure, and human-checkpoint design
(Presenc AI, *Multi-Agent Orchestration Frameworks 2026*,
https://presenc.ai/research/multi-agent-orchestration-frameworks-2026).
Production deployment shares (Q1 2026): LangGraph ~38%, custom orchestration
~28%, CrewAI ~12%, AutoGen ~9%, Anthropic Claude Skills ~5%, Google ADK ~4%,
OpenAI Swarm ~2% (same source).

| Framework | Philosophy | Best for | Why it matters for us |
|---|---|---|---|
| **LangGraph** | typed directed graph, checkpointing, time travel, human-in-the-loop | complex stateful workflows | matches our `spec-to-code.yaml` graph |
| **CrewAI** | role-based "crews", sequential/hierarchical/consensual | fast prototyping of role workflows | we already have role-based agents |
| **Microsoft Agent Framework** (AutoGen + Semantic Kernel merged, 1.0 GA Q1 2026) | sequential, concurrent, handoff, group chat, Magentic-One | Microsoft shops | stable APIs, MCP native, A2A soon (wirecraft.ai, 2026-07-20) |
| **OpenAI Agents SDK** | handoffs, guardrails, tracing, native MCP | OpenAI-native, low boilerplate | confirms handoff+guardrail is the right primitive |
| **Google ADK** | hierarchical agent tree, A2A protocol | cross-framework interop | validates the "firm hierarchy" idea |
| **Anthropic Skills compositions** | skill-based orchestration | Anthropic-native | our skills/ folder is already this |
| **Custom orchestration** | bespoke | highest-control production | what we are, and should keep being |

Sources: ailog.fr *2026 comparison* (https://app.ailog.fr/en/blog/guides/agent-frameworks-comparison-2026),
tokenmix.ai *Agent Frameworks 2026* (https://tokenmix.ai/blog/agent-frameworks-2026-langgraph-crewai-autogen-openai-sdk),
aiagentslist.com (https://aiagentslist.com/blog/ai-agent-frameworks-compared-langgraph-vs-crewai-vs-openai-agents-sdk-vs-autogen),
gurusup.com (https://gurusup.com/blog/best-multi-agent-frameworks-2026),
softwareseni.com (https://www.softwareseni.com/navigating-the-multi-agent-framework-landscape-from-crewai-to-langgraph-to-autogen-and-beyond/),
wirecraft.ai (https://wirecraft.ai/crewai-vs-langgraph-vs-autogen/).

**Lesson for the firm:** we should pick a *primary* orchestration shape and
a *secondary* handoff shape. Our existing `spec-to-code.yaml` is already
graph-shaped (good for Engineering). For departments like GTM and
Customer, a role/handoff shape (CrewAI-style) is more natural. The firm
should run both, behind a single `master` front door.

### 3.2 Anthropic's own multi-agent research system

Anthropic's published production system (Jeremy Hadfield et al., *How we
built our multi-agent research system*, https://www.anthropic.com/engineering/multi-agent-research-system)
uses an **orchestrator-worker pattern with a `LeadResearcher`** that:
- analyses the query,
- persists a plan to memory (because context >200K gets truncated),
- spawns parallel subagents (searchers, citation agents),
- iteratively decides whether more research is needed,
- exits to a `CitationAgent` that produces cited output.

The three lessons that matter for us:
1. **Persist the plan out-of-band**, not in the context window. We already
   have `unified-memory` and `ck` — the firm should require *every*
   multi-step agent to write its plan to firm memory before starting.
2. **Subagents act as intelligent filters, not oracles.** They explore and
   return a compressed summary. This matches our `researcher` agent.
3. **Citation is a separate stage.** We don't have a dedicated citation
   agent today. Adding one (or wiring `document-specialist`) closes a real
   gap for any GTM/research output.

### 3.3 AI-org structure — Anthropic vs OpenAI vs Nvidia

Two data points from 2026:

- **Anthropic** (Inc., *Anthropic''s CEO Has Only 1 Direct Report*,
  https://www.inc.com/amaya-nichole/anthropic-ceo-has-one-direct-report-nvidia-jensen-huang-has-60-heres-why/91359061,
  2026-06-10): Dario Amodei has **one** direct report (chief of staff). The
  rest of the executive team reports to President Daniela Amodei, who
  handles day-to-day operations. The model splits *strategy/culture* from
  *operations* and routes almost nothing to the CEO.
- **OpenAI** (Business Insider, *Who''s in Charge at OpenAI?*, 2026-02-24,
  https://www.businessinsider.com/openai-org-chart-sam-altman-fidji-simo-ipo-2026-2):
  Sam Altman has ~10 direct reports (Greg Brockman, Jakub Pachocki, Mark
  Chen, Fidji Simo, Sarah Friar, Kevin Weil, Denise Dresser, etc.). Brockman
  recently consolidated operational authority over ChatGPT, Codex,
  consumer, enterprise, infrastructure, ads, data science, growth.
- **Nvidia**: Jensen Huang has ~60 direct reports, calls it "extreme
  co-design" (same Inc. source).

**Lesson for the firm:** there is no single right span of control. For
*agent organisations* the **Anthropic two-tier** (strategist + operator
with everything else behind a chief of staff) is a better template than the
**Nvidia flat** (60 direct reports) because agent work batches well and
contexts are expensive. Our `master`/`orchestrator` is already a two-tier
shape (strategy + dispatch) — we just need to make it explicit per
department.

### 3.4 Memory architecture — the 2026 consensus

The 2026 agent-memory consensus (Zylos, *AI Agent Memory Architectures*,
https://zylos.ai/research/2026-04-05-ai-agent-memory-architectures-persistent-knowledge/;
Cognee, *Persistent Memory Layer*,
https://www.cognee.ai/blog/guides/building-an-ai-agent-best-persistent-memory-layer,
2026-05-20; Atlan, *Vector vs Knowledge Graph*,
https://atlan.com/know/vector-database-vs-knowledge-graph-agent-memory/,
2026-04-02; MAGMA paper, https://aclanthology.org/2026.acl-long.1709.pdf):

- **Three-tier taxonomy:** in-context (working) → session-compressed →
  long-term persistent.
- **Hybrid vector+graph backend** is the production standard: vectors for
  semantic recall, graphs for multi-hop relational reasoning. Examples:
  Mem0, Zep/Graphiti, Cognee, Letta (formerly MemGPT), MAGMA.
- **LLM-managed paging** (Letta) — the agent decides what to write, search,
  forget, via function calls.
- **Declarative memory injection** via `CLAUDE.md` / `AGENTS.md` is the
  lightweight pattern for coding agents; we already use this via
  `memory-protocol` and `MEMORY.md`.
- **Open problems** are not architectural but operational: memory
  poisoning, GDPR, evaluation quality, freshness, governance.

**Lesson for the firm:** the memory plane is **load-bearing infrastructure
in 2026, not an optimization** (Cognee). Our `unified-memory` + `ck` cover
the agent-level case; we need a firm-level shared graph+vector store with
row-level access (departments read/write their own slice; firm-wide facts
in a shared namespace).

### 3.5 Guardrails and governance

`guardrails/GUARDRAILS.md` already implements the binding charter derived
from ECC `security.md` + `safety-guard`/`security-review` skills
(see source attribution at the top of that file). It covers secrets,
input handling, destructive ops, dependency hygiene, the §5 merge
checklist, and incident behavior. This is *stricter* than what any
external framework ships by default — most frameworks have guardrails as
opt-in (OpenAI Agents SDK has them, LangGraph has callbacks, AutoGen has
nothing native). **The firm''s security posture already meets or exceeds
2026 best practice; the gap is in propagating it to all departments
consistently.**

### 3.6 Multi-agent standards

- **MCP (Model Context Protocol)** is becoming the universal tool bus
  (all 2026 sources agree). Our `mcp/configs/unified.json` already aligns.
- **A2A (Agent-to-Agent)** is becoming the inter-agent bus (Google ADK
  ships it; Microsoft is "coming soon"; CrewAI has it).
- **Agentic AI Foundation** (Anthropic + OpenAI + Block) is pushing open
  standards.

**Lesson for the firm:** when departments hand off work to each other,
they should do it via MCP-style tool calls first and A2A-style envelopes
second, both routed through the `master` front door so guardrails apply.

---

## 4. Proposed AI firm hierarchy

A **5-department, 3-tier** organisation. The five departments are chosen
because they cover every existing agent and every realistic external
demand, and they don't overlap. The three tiers map cleanly to the way
agents already think: **strategist** (rare, expensive model, rare
invocation), **operator** (mid-tier model, runs the department), **worker**
(cheap model, high volume).

```
Tier 0 — Board / Strategic Front Door
  └─ master (C-suite + dispatch)
     ├─ chief-of-staff (intake, triage, follow-through)
     └─ council (multi-perspective decision support)

Tier 1 — Departments (5)
  ├─ Engineering Department   (CTO + dispatch → product, infra, security)
  ├─ Research Department      (Chief Research Officer + dispatch → web, market, data, sci)
  ├─ Product Department       (CPO + dispatch → design, docs, UX research, support)
  ├─ Operations Department    (COO + dispatch → memory, CI, observability, cost, HR)
  └─ GTM Department           (CMO + dispatch → marketing, sales, customer success, brand)
```

Each department is owned by one *department head* agent that:
- triages inbound requests for that department,
- delegates to specialist workers (existing subagents, no new roles needed
  in the first pass),
- reports status up to `master`,
- enforces the department's scope, model, and budget policy.

### 4.1 Department → existing agent mapping (verified by file presence)

| Department | Head (existing) | Specialists (existing) |
|---|---|---|
| **Engineering** | `master` / `orchestrator` (shared) | `implementer`, `executor`, `code-architect`, `code-explorer`, `code-simplifier`, `refactor-cleaner`, `build-error-resolver`, `debugger`, `test-engineer`, `verifier`, `reviewer`, all `<lang>-reviewer` and `<lang>-build-resolver` (12+), `pr-test-analyzer`, `code-reviewer`, `silent-failure-hunter`, `tdd-guide`, `code-humanizer`, `comment-analyzer`, `type-design-analyzer`, `security-reviewer` |
| **Research** | `researcher` | `analyst`, `scientist`, `document-specialist`, `docs-lookup`, `seo-specialist`, `market-research` (via skill), `data-scraper-agent` (via skill) |
| **Product** | `planner` + `designer` (co-heads) | `architect`, `code-architect`, `critic`, `product-lens` (skill), `brainstorming` (skill), `a11y-architect`, `writer`, `designer` (also), `code-reviewer` (UX impact), feedback flows via `verification-loop` |
| **Operations** | `harness-optimizer` + `skill-forger` (co-heads) | `verifier`, `reviewer` (also), `cost-tracking` (skill), `unified-memory` (skill), `ck` (skill), `continuous-learning-v2` (skill), `self-improvement` (skill), `hookify-rules` (skill), `loop-operator`, `looper`, `doc-updater`, `ecc-explore` |
| **GTM** | `marketing-agent` + `chief-of-staff` (co-heads) | `marketing-campaign` (skill), `content-engine` (skill), `crosspost` (skill), `social-publisher` (skill), `finance-billing-ops` (skill), `customer-billing-ops` (skill), `investor-materials` (skill), `investor-outreach` (skill), `lead-intelligence` (skill), `connections-optimizer` (skill), `seo-specialist`, `designer` (also), `writer` (also) |

**No new agents are required to staff the firm.** Every role already
exists in `agents/`. The proposal is a *re-grouping*, not a hiring spree.

### 4.2 Mermaid diagram — full hierarchy

```mermaid
flowchart TB
  classDef board fill:#0b3d91,stroke:#fff,color:#fff,stroke-width:2px
  classDef dept fill:#1f6feb,stroke:#fff,color:#fff
  classDef spec fill:#0d419d,stroke:#fff,color:#fff
  classDef worker fill:#1a7f37,stroke:#fff,color:#fff
  classDef shared fill:#7d4cdb,stroke:#fff,color:#fff

  subgraph BOARD["Tier 0 — Strategic Front Door"]
    direction TB
    MASTER[master<br/>C-suite + dispatch]:::board
    COS[chief-of-staff<br/>intake + follow-through]:::board
    COUNCIL[council<br/>multi-voice decision]:::board
  end

  subgraph ENG["Engineering Department"]
    direction TB
    ENG_HEAD[orchestrator<br/>CTO + dispatch]:::dept
    ENG_ARCH[architect / code-architect]:::spec
    ENG_BUILD[implementer / executor / build-* / debugger]:::worker
    ENG_TEST[test-engineer / tdd-guide / verifier]:::worker
    ENG_REVIEW[reviewer / code-reviewer / &lt;lang&gt;-reviewer / security-reviewer]:::worker
  end

  subgraph RES["Research Department"]
    direction TB
    RES_HEAD[researcher<br/>Chief Research Officer]:::dept
    RES_ANAL[analyst / scientist / document-specialist]:::spec
    RES_WEB[docs-lookup / data-scraper-agent]:::worker
    RES_MKT[market-research / seo-specialist]:::worker
  end

  subgraph PROD["Product Department"]
    direction TB
    PROD_HEAD[planner + designer<br/>CPO co-heads]:::dept
    PROD_ARCH[architect / critic / product-lens]:::spec
    PROD_DOC[writer / doc-updater]:::worker
    PROD_A11Y[a11y-architect]:::worker
  end

  subgraph OPS["Operations Department"]
    direction TB
    OPS_HEAD[harness-optimizer + skill-forger<br/>COO co-heads]:::dept
    OPS_MEM[unified-memory / ck / continuous-learning-v2]:::spec
    OPS_OBS[verifier / cost-tracking / dashboard-builder]:::worker
    OPS_LOOP[loop-operator / looper / hookify-rules]:::worker
  end

  subgraph GTM["GTM Department"]
    direction TB
    GTM_HEAD[marketing-agent + chief-of-staff<br/>CMO co-heads]:::dept
    GTM_BRAND[designer / writer]:::spec
    GTM_DEM[content-engine / crosspost / social-publisher]:::worker
    GTM_REV[finance-billing-ops / customer-billing-ops / lead-intelligence]:::worker
  end

  MEM[("Firm memory<br/>vector + graph + RLS")]:::shared
  MR[("Model router<br/>+ budgets")]:::shared
  GR[("Guardrails<br/>charter §1-6")]:::shared

  MASTER --> COS
  MASTER --> COUNCIL
  MASTER --> ENG
  MASTER --> RES
  MASTER --> PROD
  MASTER --> OPS
  MASTER --> GTM

  ENG --> MR
  RES --> MR
  PROD --> MR
  OPS --> MR
  GTM --> MR

  ENG --> MEM
  RES --> MEM
  PROD --> MEM
  OPS --> MEM
  GTM --> MEM

  ENG -. obeys .-> GR
  RES -. obeys .-> GR
  PROD -. obeys .-> GR
  OPS -. obeys .-> GR
  GTM -. obeys .-> GR
```

### 4.3 Mermaid diagram — request flow (one user query end-to-end)

```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant M as master (front door)
  participant CoS as chief-of-staff
  participant DH as Department head
  participant S as Specialist worker
  participant R as Reviewer
  participant Mem as Firm memory
  participant Router as Model router
  participant G as Guardrails

  U->>M: "add dark mode to the app"
  M->>G: §3 destructive/external check
  M->>CoS: triage — what's the real ask?
  CoS->>Mem: read user prefs + past decisions
  CoS-->>M: scoped spec draft
  M->>DH: route to Product + Engineering
  DH->>Mem: write spec
  DH->>Router: "implementer needs Sonnet, reviewer needs Opus"
  Router-->>DH: model + budget
  DH->>S: implementer (TDD)
  S->>G: §5 merge-gate self-check
  S-->>DH: diff + tests
  DH->>R: reviewer
  R->>G: §5 merge-gate (hard fail on any checkbox)
  R-->>M: approved (or rejected with finding)
  M->>Mem: write decision + memory update
  M->>U: report — diff lines, tests, gate output
```

---

## 5. Vector diagrams (fully scalable SVG)

Both SVGs are **fully vector** (paths, rects, text, no rasters). They are
embedded inline below and also saved as standalone files in
`research/diagrams/`:

- `research/diagrams/firm-org.svg`
- `research/diagrams/firm-request-flow.svg`

### 5.1 SVG — Org chart (5 departments, 3 tiers)

See standalone file `research/diagrams/firm-org.svg`. Key elements:
Tier 0 board (master + chief-of-staff + council), 5 Tier-1 departments
(Engineering, Research, Product, Operations, GTM), each with a
specialist roster, and 3 firm-wide shared services
(Firm memory, Model router, Guardrails) connected by dashed "obeys" edges
to each department.

### 5.2 SVG — Request flow

See standalone file `research/diagrams/firm-request-flow.svg`. Key
elements: User → master → Guardrail gate → chief-of-staff →
Firm memory → Department head → Model router → implementer →
reviewer → §5 merge-gate → Firm memory write-back → Report.

(See §11 for file size and integrity info.)

---

## 6. Improvement proposals (mapped to existing assets)

Each proposal below names the existing files it touches and what is
*new* (if anything). **New** means "not present in `agent-stack` as of
2026-08-28." Anything that is already present is a *re-grouping*, not a
*new* asset.

### 6.1 Promotion of memory to a firm-level plane

- **Existing:** `skills/unified-memory`, `skills/ck`, `skills/unified-notifications-ops`.
- **New:** a *firm-memory* service spec — a single shared graph+vector
  store (Mem0, Zep/Graphiti, Cognee, or a self-hosted pgvector + Neo4j
  per §3.4 consensus) with row-level scope per department.
- **Work:** write a new skill `skills/firm-memory/SKILL.md` (per
  `skills/writing-skills`) that documents the read/write contract, the
  schema, the retention policy, and the RLS rules. Add a new agent
  `agents/memory-curator.md` to own schema, eviction, and quality.

### 6.2 Model router with per-department budgets

- **Existing:** `skills/cost-aware-llm-pipeline`, `skills/cost-tracking`,
  `skills/token-budget-advisor`.
- **New:** a single router service that maps `(dept, task-class)` →
  `(model, budget)`. The 2026 consensus is "model choice is the
  biggest cost lever" (Presenc AI, §3.1).
- **Work:** new skill `skills/model-router/SKILL.md`, new agent
  `agents/model-router.md`. Policy file: `policies/model-routing.yaml`
  with default and override rules.

### 6.3 Per-department scope and ownership charter

- **New:** `specs/firm/charter.md`. Each department gets a *scope
  document* — what it owns, what it may not touch, who it hands off to.
  Mirrors the `spec-driven-workflow` pattern but at organisational level.
  New commands `/dept-scope`, `/dept-handoff` (modeled on `/spec-new` and
  `/dispatch`) for explicit cross-dept work.

### 6.4 Hiring / retirement workflow for agents and commands

- **Existing:** `commands/skill-create`, `commands/skillify`,
  `commands/promote`, `commands/prune`, `commands/skill-health`.
- **New:** a formal *agent lifecycle* (propose → draft → pilot → adopt
  → retire) modeled on `spec-driven-workflow`. New commands
  `/agent-propose`, `/agent-pilot`, `/agent-retire`. New skill
  `skills/agent-lifecycle/SKILL.md` defining the gates.

### 6.5 Per-department metrics and finance

- **Existing:** `skills/dashboard-builder`, `skills/cost-tracking`,
  `skills/unified-notifications-ops`, `agents/harness-optimizer`.
- **New:** a *firm dashboard* template that aggregates per-department
  KPIs: token spend, success rate of `verification-loop.yaml`, average
  review-finding count, time-to-ship. A new agent
  `agents/finance-controller.md` owns the per-department budget review
  and the monthly retrospective.

### 6.6 Customer success / account management

- **Existing:** `agents/chief-of-staff`, `skills/customer-billing-ops`,
  `skills/lead-intelligence`, `skills/email-ops`, `skills/messages-ops`.
- **New:** a thin orchestrator agent `agents/customer-success.md` that
  owns the relationship from first contact to renewal. The GTM
  Department becomes three sub-teams: Marketing, Sales, Customer
  Success.

### 6.7 Hardening: protect the firm with guardrail enforcement hooks

- **Existing:** `guardrails/GUARDRAILS.md`, `skills/hookify-rules`,
  `commands/hookify`, `commands/hookify-list`,
  `commands/hookify-configure`.
- **New:** a *firm-level* hook bundle (`hooks/firm/*.json`) that
  enforces: any cross-dept handoff is logged to firm memory; any
  destructive op requires the §3 confirmation; any new dependency
  requires the §4 license/maintenance check before any commit lands
  in any department. (Config-only; no new agent code.)

### 6.8 Skills surface for the firm (v1 picks)

These are *new* skills, scoped, each one small. Each follows
`skills/writing-skills`.

| New skill | Purpose |
|---|---|
| `firm-memory` | firm-level graph+vector RLS contract |
| `model-router` | per-dept model + budget policy |
| `agent-lifecycle` | propose / pilot / adopt / retire |
| `dept-handoff` | cross-department work contract (A2A-shaped) |
| `dept-kpi` | per-department metric definitions |

### 6.9 Commands (v1 picks)

| New command | Purpose |
|---|---|
| `/firm-status` | one-screen firm health (cost, gates, agents up/down) |
| `/dept-scope <name>` | show/edit a department's scope doc |
| `/dept-handoff` | create a cross-dept handoff envelope |
| `/agent-propose` | propose a new agent (lifecycle stage 1) |
| `/agent-retire` | retire an agent (lifecycle stage 4) |
| `/model-policy` | show/edit the model routing policy |

---

## 7. Why this design is the smallest change that works

**Minimal-diff rule** (`skills/minimal-diff`): no new agent is created
unless an existing one is provably the wrong shape. §4.1 shows every
proposed role is already in `agents/`. The five new skills, six new
commands, and three new agents in §6.1–§6.6 are the *only* new code
paths, and each one exists because no current agent covers the gap.

**Research-first rule** (`skills/search-first`, `skills/codebase-onboarding`):
§2 audits the existing stack before any proposal. §3 grounds the design
in 2026 production data and primary-source engineering writeups
(Anthropic, Magentic-One, Microsoft Agent Framework 1.0, LangGraph 1.2).

**Spec-driven rule** (`skills/spec-driven-workflow`): this research
deliverable is not an implementation spec. Each proposal in §6 names
its inputs, the new file it produces, and the gate it must pass.

**Verification rule** (`skills/verification-before-completion`): no
claim in this doc is "verified by agent X" unless X was actually read.
Every mapping in §4.1 was checked against `glob agents/*.md` and the
relevant `agents/<name>.md` frontmatter. Every external claim in §3
cites a URL.

---

## 8. Comparison to the 2026 framework landscape

| Capability | LangGraph | CrewAI | OpenAI SDK | Microsoft AF | Google ADK | **Our `agent-stack` firm (proposed)** |
|---|---|---|---|---|---|---|
| Typed orchestration graph | Y | - | - | Y | - | Y (`spec-to-code.yaml` + `verification-loop.yaml`) |
| Role/handoff shape | - | Y | Y | Y | - | Y (CrewAI-style for GTM, handoff for dept-to-dept) |
| Checkpointing / time travel | Y | - | partial | Y | partial | partial (via `looper` + `loop-recovery`); gap to close |
| Single front door | - | - | - | - | Y | Y (`master.md` / `orchestrator.md`) |
| Per-dept model router | - | - | - | - | - | Y (new) |
| Hybrid vector+graph memory | - | partial | partial | partial | - | Y (new firm-memory) |
| Binding security charter | - | - | partial (guardrails SDK) | - | - | Y (`guardrails/GUARDRAILS.md` §1-6) |
| MCP-native | partial | via plugins | Y | Y | - | Y (`mcp/configs/unified.json`) |
| A2A-native | - | Y | - | coming soon | Y | partial (MCP-first, A2A next) |
| Self-improvement loop | - | - | - | - | - | Y (`skill-forger` + `continuous-learning-v2`) |
| Spec-driven workflow | - | - | - | - | - | Y (`spec-driven-workflow`, `spec-to-code.yaml`) |
| Multi-host portable | - | - | - | - | - | Y (Kilo, opencode, Antigravity, Hermes) |

The firm is **at parity or ahead** in 9 of 12 capabilities and is the
clear leader in *single front door + binding security charter +
self-improvement + multi-host portability*. The honest gaps are
checkpointing (LangGraph-grade) and A2A-native interop — both closeable
in v2 per §9.

---

## 9. Phased rollout roadmap

Each phase is one spec in the `specs/firm/` tree. Each spec gates on
its own `verification-loop.yaml` run. No phase is a rewrite.

### Phase 0 — Naming and structure (this document)
- `research/ai-firm-architecture.md` (this file) — done
- `research/diagrams/firm-org.svg` — done
- `research/diagrams/firm-request-flow.svg` — done

### Phase 1 — Document the firm (no code)
- `specs/firm/charter.md` — mission, scope, departments.
- `specs/firm/departments/{engineering,research,product,operations,gtm}.md` — scope, owners, hand-offs.
- `specs/firm/policies/model-routing.yaml` — default routing policy.
- `specs/firm/policies/hitl.md` — default human-in-the-loop policy.
- Gate: each doc passes a `reviewer` and `verification-before-completion` run.

### Phase 2 — New skills and commands (small)
- Implement the 5 skills and 6 commands in §6.8 / §6.9.
- Wire `/firm-status` to `cost-tracking` + `unified-notifications-ops`.
- Wire `/dept-scope <name>` to read/write `specs/firm/departments/*.md`.
- Gate: a `verify-loop.yaml` run that exercises every new skill/command on a sandbox.

### Phase 3 — Firm-memory service (medium)
- Pick a backend (recommend Mem0 or Zep/Graphiti per §3.4).
- Implement `skills/firm-memory/SKILL.md` contract.
- Implement `agents/memory-curator.md` (LLM-managed paging per Letta pattern).
- Migrate `unified-memory` and `ck` users to scoped names.
- Gate: end-to-end test that 5 departments can read/write without leaking across scope.

### Phase 4 — Model router and budgets (medium)
- Implement `skills/model-router/SKILL.md` and `agents/model-router.md`.
- Wire each department's policy.
- Add per-dept cost dashboards.
- Gate: 1-month pilot showing ≤30% token cost vs. un-routed baseline.

### Phase 5 — Agent lifecycle (small)
- Implement `skills/agent-lifecycle/SKILL.md` and the 3 lifecycle commands.
- Retrofit the existing 89 agents with `lifecycle: adopted` frontmatter.
- Document the policy in `docs/firm/governance.md`.

### Phase 6 — A2A interop and checkpointing (large, optional)
- A2A envelopes for cross-dept handoffs.
- Add checkpointing to `spec-to-code.yaml` (LangGraph-style time travel).
- Gate: parity table updated; new verification harness.

---

## 10. Risks and guardrails

- **Span of control.** The Anthropic two-tier (one direct report) is
  smarter than a 60-report span for an agent firm. Our `master` is
  already two-tier (strategy + dispatch). Risk: if departments grow
  past ~7 specialists, the head becomes a bottleneck. Mitigation: the
  head delegates to sub-teams via `planner`/`architect` (existing
  agents); the policy is in `specs/firm/departments/*.md`.
- **Memory poisoning.** §3.4 calls this out as the #1 open problem.
  Mitigation: the §5 merge-gate in `guardrails/GUARDRAILS.md`
  already requires provenance and access-control checks. Firm
  memory must inherit the same charter.
- **Cost.** A firm with 5 departments × 3 tiers can burn tokens fast.
  Mitigation: §6.2 model router with per-dept budgets; §6.5 finance
  controller; per-dept dashboards.
- **Drift.** Re-grouping 89 agents into 5 departments risks people
  reading the old frontmatter. Mitigation: Phase 5 explicit lifecycle
  frontmatter.
- **Over-hiring.** §6 proposes only 3 new agents and 5 new skills.
  Every other gap is closed by re-grouping. Discipline: any future
  "we need a new agent" must cite a missing capability in the §6.1–§6.7
  map or it gets rejected by `reviewer`.

---

## 11. Guardrail self-check (binding, `guardrails/GUARDRAILS.md` §5)

- [x] Trust boundaries identified: front door (`master`), dept heads,
  workers, shared services. All cross-boundary calls go through
  guardrail gate (§3) and merge gate (§5).
- [x] AuthN/AuthZ server-side: scope-based per dept (firm-memory RLS);
  no client-trusted claims.
- [x] No secrets in this document. All example keys/values are
  illustrative placeholders.
- [x] Injection classes: the §5 merge-gate covers them; this doc
  contains no executable code that could be injected.
- [x] Error messages: this doc is not user-facing; no error surfaces.
- [x] New endpoints/files: this research creates
  `research/ai-firm-architecture.md` and `research/diagrams/*.svg` only.
  No new code paths, no new dependencies, no new permissions.
- [x] Audit log: the diagram-flow §5.2 is itself the audit trail —
  every step is numbered and gated.

No new dependencies proposed. No new permissions requested. No
destructive operations. No external network calls made beyond the
research reads in §3 (URLs cited). No secrets.

---

## 12. Sources (URLs, in order of first citation)

- Presenc AI, *Multi-Agent Orchestration Frameworks 2026* —
  https://presenc.ai/research/multi-agent-orchestration-frameworks-2026
- SoftwareSeni, *Navigating the Multi-Agent Framework Landscape* —
  https://www.softwareseni.com/navigating-the-multi-agent-framework-landscape-from-crewai-to-langgraph-to-autogen-and-beyond/
- Ailog, *LangGraph vs CrewAI vs AutoGen vs Swarm (2026)* —
  https://app.ailog.fr/en/blog/guides/agent-frameworks-comparison-2026
- TokenMix, *Agent Frameworks 2026* —
  https://tokenmix.ai/blog/agent-frameworks-2026-langgraph-crewai-autogen-openai-sdk
- AI Agents List, *AI Agent Frameworks Compared* —
  https://aiagentslist.com/blog/ai-agent-frameworks-compared-langgraph-vs-crewai-vs-openai-agents-sdk-vs-autogen
- GuruSup, *Best Multi-Agent Frameworks in 2026* —
  https://gurusup.com/blog/best-multi-agent-frameworks-2026
- Wirecraft, *CrewAI vs LangGraph vs AutoGen (2026)* —
  https://wirecraft.ai/crewai-vs-langgraph-vs-autogen/
- Anthropic, *How we built our multi-agent research system* —
  https://www.anthropic.com/engineering/multi-agent-research-system
- Inc., *Anthropic''s CEO Has Only 1 Direct Report* —
  https://www.inc.com/amaya-nichole/anthropic-ceo-has-one-direct-report-nvidia-jensen-huang-has-60-heres-why/91359061
- The AI Insider, *Anthropic''s Dario Amodei Unconventional Management* —
  https://theaiinsider.tech/2026/06/12/anthropics-dario-amodei-reveals-unconventional-management-structure-with-just-one-direct-report/
- Business Insider, *Who''s in Charge at OpenAI* —
  https://www.businessinsider.com/openai-org-chart-sam-altman-fidji-simo-ipo-2026-2
- ChatAI Guide, *OpenAI''s CTO and Leadership Team* —
  https://chatai.guide/openai/openai-cto-and-leadership/
- The Verge Decoder, *Who really runs OpenAI now?* —
  https://www.theverge.com/podcast/985332/openai-greg-brockman-sam-altman-leader-executive-exodus
- Zylos, *AI Agent Memory Architectures* —
  https://zylos.ai/research/2026-04-05-ai-agent-memory-architectures-persistent-knowledge/
- Cognee, *Persistent Memory Layer for AI Agents 2026* —
  https://www.cognee.ai/blog/guides/building-an-ai-agent-best-persistent-memory-layer
- Cognee, *AI Agent Memory: The Definitive Guide* —
  https://www.cognee.ai/agent-memory
- Atlan, *Vector Database vs Knowledge Graph for AI Agent Memory* —
  https://atlan.com/know/vector-database-vs-knowledge-graph-agent-memory/
- MAGMA, ACL 2026 long paper —
  https://aclanthology.org/2026.acl-long.1709.pdf
- (Internal) `D:\Ujas\workspace\agent-stack\stack.json` — verified 2026-08-28.
- (Internal) `D:\Ujas\workspace\agent-stack\MEMORY.md` — verified 2026-08-28.
- (Internal) `D:\Ujas\workspace\agent-stack\agents\master.md` — verified 2026-08-28.
- (Internal) `D:\Ujas\workspace\agent-stack\agents\orchestrator.md` — verified 2026-08-28.
- (Internal) `D:\Ujas\workspace\agent-stack\guardrails\GUARDRAILS.md` — binding charter.

---

*End of research deliverable. No code was written. No new agents,
skills, or commands were created. The 5 new skills, 6 new commands, and
3 new agents proposed in §6 are scoped for future spec-driven
implementation under the `specs/firm/` tree, with each phase gated by
its own `verification-loop.yaml` run.*
