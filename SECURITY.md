# Security policy

## Scope

This policy covers the source in this repository and the published
agent-stack artifacts. The MCP endpoint is intended for a trusted local or
controlled environment; review the deployment guidance before exposing it to
another network.

## Reporting a vulnerability

Do not open a public issue for an unpatched vulnerability. Use the repository
owner’s private security contact or security advisory mechanism, if enabled.
If no private channel is configured, contact a maintainer and request one
without including exploit details in public comments.

Please include the affected version or commit, component/path, impact,
reproduction steps, and any mitigation. Redact credentials, personal data,
and working exploits from the initial report where possible.

Maintainers will acknowledge receipt when practical, investigate, coordinate a
fix and disclosure timeline with the reporter, and credit the reporter only
with permission. There is no guaranteed response or fix timeline.

## Safe contribution practices

- Never commit API keys, tokens, passwords, private keys, or copied production
  data.
- Keep network exposure, file access, shell execution, and destructive actions
  constrained and documented.
- Review dependency changes and lockfile updates for source and license impact.
- Use the project guardrails and report suspected supply-chain or provenance
  issues as security concerns.

Security, provenance, and license review in this document are not legal advice.

## MCP HTTP exposure defaults

The HTTP transport binds to `0.0.0.0` inside the recommended Docker
container so the published port can be reached from the host. The endpoint
has no OAuth layer and is intended for a trusted local or controlled network;
this is not a public-authenticated deployment. Do not publish port 666 to the
internet without placing an authenticated, TLS-terminating proxy and an
appropriate network policy in front of it. Use HTTPS and client certificates
when the deployment requires transport-level client authentication.

The static release gate checks documentation for claims that combine this bind
address or OAuth-disabled behavior with public exposure language.
