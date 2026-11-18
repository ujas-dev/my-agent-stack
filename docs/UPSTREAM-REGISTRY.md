# Upstream registry and refresh policy

This project combines original orchestration code with reviewed, adapted
content from external projects. This registry records the latest review pins;
it is not a claim that every upstream file is copied into this repository.

## Reviewed pins (2026-10-20)

| Source | Reviewed pin | License | Use in this project | Policy |
|---|---|---|---|---|
| `obra/superpowers` | `v7.0.0` / `bb92a7774141` | MIT | verification, brainstorming, review ideas | adapt selectively; do not import hooks/plugin runtime |
| `affaan-m/ECC` | `v2.2.3` / `6f1881aeafa3` | MIT | rules, eval-harness, security patterns | reconcile by diff; preserve source notices |
| `anthropics/skills` | `dbd4588f9e10` | per-directory; mixed | skill format and selected compatible skills | inspect license per directory; exclude restricted document packs unless cleared |
| `Yeachan-Heo/oh-my-claudecode` | `v5.7.5` / `6688a30e90d7` | MIT | orchestration and parser lessons | adapt Team concepts; do not import Claude runtime |
| `github/spec-kit` | `v1.2.2` / `f68ffcab37a2` | MIT | spec, bug-fix, assessment, convergence ideas | keep process concepts; do not add Python CLI dependency |
| `HKUDS/OpenHarness` | `v0.1.9` / `9b2efd795c6` | MIT | dry-run/readiness and skill compatibility ideas | do not import Python runtime or gateways |
| `NousResearch/hermes-agent` | `v0.22.2` / `31df12278906` | MIT | Agentskills compatibility and provenance patterns | do not import gateway, scheduler, or credentials |
| `addyosmani/agent-skills` | `0.6.13` / `aeac41d4d005` | MIT | evidence, lifecycle, personas, shared references | preserve reference relationships; adapted locally |
| `DietrichGebert/ponytail` | `v5.3.2` / `09c434ab73ca` | MIT | minimal-review principles | optional only; never overrides security or verification |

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
