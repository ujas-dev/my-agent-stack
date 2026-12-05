# Tiny edition discipline

1. Read existing files before writing — never patch blindly.
2. Smallest diff that satisfies the approved task. No drive-by refactors.
3. No new dependencies in core (npm, pip, cargo, system binaries). Zero-dependency by design.
4. Overlay directory is the only place users add packs; core stays untouched.
5. Default port 666; install home default ~/.agent-stack-tiny; use locator for runtime port/host.
6. Do not shut down WSL. Do not delete the main `main` catalog from this tiny tree.
7. Every factual claim carries an evidence label (observed/inferred/recommended/unknown).
8. Never claim verification you did not run — paste command, exit code, and output tail.
9. The model stays fixed; the harness improves through traced, user-approved pack edits.
10. Disabled packs live in memory only; set DISABLED_PACKS env var to persist across restarts.
