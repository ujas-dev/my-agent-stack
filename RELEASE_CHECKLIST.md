# Release checklist

Use this checklist for every public source or artifact release. Record the
release version, commit, reviewer, and date in the release notes.

## Scope and source state

- [ ] Confirm the intended release commit and inspect `git status` for
      accidental, generated, or secret files.
- [ ] Confirm package/version metadata, README claims, catalog counts, and
      API documentation describe the same tree.
- [ ] Confirm no MCP implementation or client configuration changed outside
      the intended scope.

## License and provenance

- [ ] Read `LICENSE`, `THIRD_PARTY_NOTICES.md`, and `PROVENANCE.md` together.
- [ ] Inventory retained and adapted files, including file-local licenses and
      notices; resolve every **HOLD**, mixed, or unknown item.
- [ ] Verify source URLs, exact revisions, attribution, and redistribution
      permissions for every third-party item in the artifact.
- [ ] Generate a dependency license report from the exact lockfile/artifact;
      archive it with the release evidence.
- [ ] Confirm original project material is covered by the intended MIT license
      and that no third-party file is silently relicensed.
- [ ] If releasing a clean-room edition, verify the clean-room design record,
      source separation, similarity scan, and independent implementation log.

## Security and community

- [ ] Review `SECURITY.md`, `CODE_OF_CONDUCT.md`, and contributor contact
      paths; ensure private reporting is actually configured before release.
- [ ] Scan the release contents and history for secrets and private data.
- [ ] Review dependency, container, installer, and network-exposure changes.

## Automated static gate

Run the dependency-free publication gate from the repository root:

```bash
node scripts/validate-catalog.mjs
```

It checks catalog/frontmatter uniqueness, README and documentation counts, root
publication files, benchmark manifests, package/publication versions, and
secret-like content in tracked files. `service.json` is excluded and is never
read or printed. The GitHub Actions static workflow runs this check only. MCP
Node integration tests require Docker and must be run separately in the
container-backed test environment.

## Verification and publication

- [ ] Run the repository’s applicable static/catalog checks without assuming
      Node dependencies are installed.
- [ ] Run the release-specific test/smoke checks in the supported environment;
      record failures and exclusions rather than hiding them.
- [ ] Inspect the final archive contents, notices, README links, and version.
- [ ] Tag and publish only after a maintainer records approval and the
      unresolved-items list is empty.

This checklist documents an engineering process. License and provenance review
is not legal advice; obtain qualified legal review for uncertain distribution
questions.
