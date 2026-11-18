# Contributing to agent-stack

Thank you for helping improve the project. Contributions should be focused,
traceable, and easy to review.

## Before opening a change

1. Read the relevant architecture and workflow documentation.
2. Search existing issues and changes so the work is not duplicated.
3. Keep the change scoped to one problem and explain the user-visible result.
4. Do not add secrets, credentials, private data, generated dependency trees,
   or unrelated formatting churn.
5. For imported or adapted material, update `PROVENANCE.md` and
   `THIRD_PARTY_NOTICES.md` before requesting review.

## Change requirements

- Preserve the MCP API and existing client behavior unless the change is
  explicitly about that interface.
- Add or update meaningful verification for behavior changes. Documentation
  changes should include static checks or a clear manual verification note.
- Keep catalog metadata, counts, names, and references synchronized.
- Explain security, compatibility, and provenance impact in the pull request.
- Do not claim a check passed unless it was actually run.

## Pull requests

Describe the problem, approach, affected paths, checks run, and any known
limitations. Include provenance and license evidence for new third-party
content. A maintainer may request smaller commits or a follow-up issue when a
change combines unrelated concerns.

Contributors are expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md)
and to report vulnerabilities through [SECURITY.md](SECURITY.md).

The project’s licensing and provenance guidance is a publication aid;
license and provenance review is not legal advice.
