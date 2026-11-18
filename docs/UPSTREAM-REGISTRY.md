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
| `Yeachan-Heo/oh-my-claudecode` | `v5.8.4` / `b93059fb` | MIT | orchestration and parser lessons, skills | adapt Team concepts; do not import Claude runtime |
| `github/spec-kit` | `v1.4.2` / `1e421b58` | MIT | spec, bug-fix, assessment, convergence ideas | keep process concepts; do not add Python CLI dependency |
| `HKUDS/OpenHarness` | `v0.1.9` / `a0f8552c` | MIT | dry-run/readiness and skill compatibility ideas | do not import Python runtime or gateways |
| `NousResearch/hermes-agent` | `v0.23.2` / `ae2a81cc` | MIT | Agentskills compatibility and provenance patterns | reviewed but **not imported** (runtime/integration skills) |
| `addyosmani/agent-skills` | `0.6.16` / `39b723ce` | MIT | evidence, lifecycle, personas, shared references | preserve reference relationships; adapted locally |
| `DietrichGebert/ponytail` | `v5.3.3` / `7801d061` | MIT | minimal-review principles | optional only; never overrides security or verification |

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
