# Upstream registry and refresh policy

This project combines original orchestration code with reviewed, adapted
content from external projects. This registry records the latest review pins;
it is not a claim that every upstream file is copied into this repository.

## Reviewed pins (2026-11-19)

| Source | Reviewed pin | License | Use in this project | Policy |
|---|---|---|---|---|
| `obra/superpowers` | `v7.0.2` / `22f0b463e7a5` | MIT | verification, brainstorming, review ideas | adapt selectively; do not import hooks/plugin runtime |
| `affaan-m/ECC` | `v2.2.3` / `c05b2d66` | MIT | rules, eval-harness, security patterns, skills | reconcile by diff; preserve source notices |
| `anthropics/skills` | `e4bb5d960d87` | Apache-2.0 per directory | skill format and selected compatible skills | inspect license per directory; keep per-skill LICENSE.txt |
| `Yeachan-Heo/oh-my-claudecode` | `v5.8.10` / `a1ae209` | MIT | orchestration and parser lessons, skills | adapt Team concepts; do not import Claude runtime |
| `github/spec-kit` | `v1.4.8` / `4ffb98d` | MIT | spec, bug-fix, assessment, convergence ideas | keep process concepts; do not add Python CLI dependency |
| `HKUDS/OpenHarness` | `v0.1.9` / `a0f8552c` | MIT | dry-run/readiness and skill compatibility ideas | do not import Python runtime or gateways |
| `NousResearch/hermes-agent` | `v0.23.2` / `ae2a81cc` | MIT | Agentskills compatibility and provenance patterns | reviewed but **not imported** (runtime/integration skills) |
| `addyosmani/agent-skills` | `0.6.16` / `39b723ce` | MIT | evidence, lifecycle, personas, shared references | preserve reference relationships; adapted locally |
| `DietrichGebert/ponytail` | `v5.3.3` / `7801d061` | MIT | minimal-review principles | optional only; never overrides security or verification |

## Refresh record (2026-12-05, derived_from + registry)

Re-cloned `stack.json` `derived_from` repos plus the rest of this registry
into `.tmp/upstream/` (gitignored). Stack-authored packs were **not**
overwritten. Collision policy: skip or keep the existing `ecc-`/`omc-` prefix.

| Source | Pin | Result |
|---|---|---|
| `github/spec-kit` | `v1.4.8` / `4ffb98d` | Reviewed. New files are Specify CLI extension commands (`speckit.*`) that depend on the Python CLI; **not imported**. |
| `obra/superpowers` | `v7.0.2` / `22f0b46` | All 15 upstream packs already in `skills/`; 0 new names |
| `affaan-m/ECC` | `v2.2.3` / `c05b2d6` | Upstream skill/agent trees already merged. ECC `rules/` 122 files **byte-identical** to `rules/upstream/ecc/` (local extra: `RULES-ANALYSIS.md`). Skipped colliding command `sessions`. |
| `anthropics/skills` | `c82f95b` | 19 skill packs already present (each with LICENSE.txt); 0 new |
| `Yeachan-Heo/oh-my-claudecode` | `v5.8.10` / `a1ae209` | `skills/reframe` already imported. Skipped colliding `explore` / `compact` (kept as `omc-*`). |

Guardrails, operative rules, and workflow YAMLs in this repo are original or adapted, not verbatim upstream trees, so they were left as-is.

## Refresh record (2026-12-05, earlier)

Re-cloned pinned releases into `.tmp/upstream/` (gitignored). Duplicate
catalog names were skipped, not overwritten.

| Source | Pin | Added |
|---|---|---|
| `Yeachan-Heo/oh-my-claudecode` | `v5.8.10` / `a1ae209` | `skills/reframe` (MIT). Skipped colliding names `plan`, `review`, `explore`, `compact`, `commands` (already present as `omc-*` / local packs). |
| `obra/superpowers` | `v7.0.2` / `22f0b46` | none new |
| `affaan-m/ECC` | `v2.2.3` / `c05b2d6` | none new (skipped colliding `sessions`) |
| `anthropics/skills` | `c82f95b` | none new |
| `github/spec-kit` | `v1.4.2` / `1e421b5` | none new |
| `HKUDS/OpenHarness` | `v0.1.9` / `a0f8552` | none new |
| `addyosmani/agent-skills` | `0.6.16` / `39b723c` | none new |
| `DietrichGebert/ponytail` | `v5.3.3` / `7801d06` | none new |
| `NousResearch/hermes-agent` | still not imported | runtime-specific optional-skills excluded |

## Refresh record (2026-11-19)

Imported as new catalog entries (duplicate names skipped, not overwritten):

| Source | Added |
|---|---|
| `ECC` | `i18n-sync` — 1 × skill |
| `OpenHarness` | `harness-eval`, `pr-merge` — 2 × skill |
| `addyosmani/agent-skills` | 24 × skill, 2 × agent, 8 × command |
| `anthropics/skills` | 16 × skill (each with its Apache-2.0 `LICENSE.txt`) |
| `Yeachan-Heo/oh-my-claudecode` | 84 × skill, 1 × agent (`omc-explore`), 1 × command (`omc-compact`) |
| `DietrichGebert/ponytail` | 6 × skill |
| `github/spec-kit` | 2 × skill, 8 × command |

Excluded on purpose: `NousResearch/hermes-agent` (179 runtime-specific
`optional-skills` packs), and existing packs were not overwritten, so local
adaptations are preserved. Canonical roots only were used (ECC `skills/`,
omc `skills/`, etc.), not the mirrored `.agents/`, `.cursor/`, or translated
`docs/*/skills/` copies.


## Import rules

1. Prefer a reviewed, pinned release over an unpinned branch.
2. Record copied versus adapted content in frontmatter or this registry.
3. Check duplicate names before importing agents, skills, commands, or workflows.
4. Keep runtime hooks, plugins, MCP definitions, schedulers, gateways, and
   host-specific installers out of this catalog unless implemented deliberately.
5. Preserve license and attribution obligations for copied material.
6. A source update is not complete until catalog validation and MCP smoke tests
   run against the resulting tree.

## Current local adaptations

The following additions are original agent-stack adaptations inspired by the
reviewed source ideas rather than copied runtime files:

- `agents/evidence-auditor.md`
- `agents/benchmark-engineer.md`
- `skills/evidence-first-answering/SKILL.md`
- `skills/benchmark-harness/SKILL.md`
- `skills/minimal-review/SKILL.md`
- `workflows/pipelines/accuracy-gate.yaml`
- `workflows/pipelines/benchmark-loop.yaml`
