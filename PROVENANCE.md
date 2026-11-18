# Provenance and licensing record

This record explains how repository material was authored, adapted, or
retained. It is intentionally conservative: a reference to an upstream
project is not proof that every file from that project is present or that a
license applies uniformly across it.

Future independent work must follow [`docs/CLEAN-ROOM-POLICY.md`](docs/CLEAN-ROOM-POLICY.md).

## Categories

- **Original** — created for agent-stack without copying an upstream file.
- **Adapted** — local implementation or documentation shaped by an upstream
  concept, with local wording and structure.
- **Retained** — source text or files kept from an upstream project; the
  source notice and license must travel with the material.
- **Generated** — produced from repository data or templates; review the
  inputs and generation process before release.

## Repository-level record

| Scope | Category | Sources and evidence | Release requirement |
|---|---|---|---|
| `mcp/`, `agents/`, local commands, local workflows, guardrails, and project docs | Original or adapted | Git history, local authorship, and file-local `origin` metadata where present | Apply the root MIT license only after confirming the file has no retained third-party text. |
| `rules/upstream/ecc/` | Retained | `docs/UPSTREAM-REGISTRY.md`, source URLs, and the directory contents | Preserve upstream notices and pin the reviewed revision in the release record. |
| `rules/upstream/ECC-RULES.md`, `rules/upstream/spec-kit-SDD.md`, `rules/upstream/superpowers-agent-guidelines.md` | Retained or curated | Each file’s source header and `docs/UPSTREAM-REGISTRY.md` | Keep attribution; do not remove source labels or describe extracts as original. |
| Skills with local `LICENSE.txt` files | Retained | The license file next to the skill | Package the license with the skill and review any additional notices. |
| `package-lock.json` dependency tree | Generated/third-party | Lockfile and package metadata at release time | Produce and archive a dependency license report for the exact artifact. |

## Refresh record

The current reviewed source pins and adaptation notes are maintained in
[`docs/UPSTREAM-REGISTRY.md`](docs/UPSTREAM-REGISTRY.md). When importing or
refreshing material, record:

- canonical repository URL and exact tag or commit;
- date and reviewer;
- whether files were copied, curated, or independently rewritten;
- applicable license and copyright/notice requirements;
- paths affected and paths intentionally excluded;
- validation performed, including duplicate-name and notice checks.

Do not copy upstream source text into new files merely to satisfy attribution.
Keep a short source reference and the required notice, and retain source text
only when redistribution is permitted and publication is intentional.

## Unresolved items

Before the first public release, the maintainer must resolve any file whose
license is described as mixed, directory-specific, inferred, or unknown. A
release must not silently convert an unresolved item into an MIT-licensed
artifact.

This provenance and license review is not legal advice. Consult qualified
counsel when the record does not establish a clear right to redistribute or
when licenses may be incompatible.
