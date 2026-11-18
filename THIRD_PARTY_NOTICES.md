# Third-party notices

This file records known third-party material retained in the repository. It is
an inventory and release aid, not a substitute for the license text that may
be included with an individual file. Read it with [PROVENANCE.md](PROVENANCE.md)
and the file-local notices.

## Notice inventory

| Material or path | Upstream | License signal | Treatment and required action |
|---|---|---|---|
| `rules/upstream/ecc/` and `rules/upstream/ECC-RULES.md` | [Everything Claude Code](https://github.com/affaan-m/ECC) | MIT, per the reviewed registry | Retained upstream rule material. Keep attribution and verify the pinned revision before release. |
| `rules/upstream/spec-kit-SDD.md` and related workflow ideas | [GitHub Spec Kit](https://github.com/github/spec-kit) | MIT, per the reviewed registry | Curated/adapted material. Confirm the file-level headers and current upstream terms before redistribution. |
| `rules/upstream/superpowers-agent-guidelines.md` and related ideas | [Superpowers](https://github.com/obra/superpowers) | MIT, per the reviewed registry | Contains a retained reference extract identified in the file. Keep the source link and review whether the extract should remain in a published build. |
| Selected skills and references listed in `docs/UPSTREAM-REGISTRY.md` | Multiple reviewed projects | Mixed; directory-specific review required | Adaptations must retain source attribution and must not be treated as MIT merely because the repository default is MIT. |
| `skills/frontend-design/LICENSE.txt`, `skills/skill-creator/LICENSE.txt`, `skills/webapp-testing/LICENSE.txt` | Bundled skill sources | Apache License 2.0 text present locally | Keep each local license with its corresponding skill; check notices and attribution when packaging or redistributing. |
| npm packages in `package-lock.json` | npm ecosystem | Package-specific | Generate a dependency license report for a release artifact; do not infer package licensing from this file alone. |

## Review rules

1. A repository-wide MIT notice covers original work only.
2. A copied or substantially retained file needs a source, revision, license,
   and required notice recorded in `PROVENANCE.md` or beside the file.
3. Adapted ideas should be described as adaptations; do not present upstream
   wording, code, or files as original work.
4. If a license, copyright holder, or redistribution permission is unclear,
   mark the item **HOLD**, do not publish it, and ask the project owner for a
   decision.
5. Regenerate dependency notices from the lockfile and the exact release
   artifact; a hand-maintained list is not evidence that all transitive
   dependencies were reviewed.

License and provenance review is not legal advice. Obtain qualified legal
review for questions about compatibility, attribution, relicensing, or
distribution obligations.
