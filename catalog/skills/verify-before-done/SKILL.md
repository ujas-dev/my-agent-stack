---
name: verify-before-done
description: Run tests and linters before claiming success. Never claim verification you did not run. Include command, exit code, and a short tail of output.
---

# Verify-before-done

A task is done only when verified:

- **Run the real command:** `node test.mjs` for this project. Report exit code and output tail.
- **Health:** `GET /health` on the running server → `{status: ok}`.
- **Metrics:** `GET /metrics` → RSS MiB, uptime, pack counts.
- **No phantom verification:** never say "tests pass" or "CI green" unless you ran the command and have the output.
- **Include evidence:** command + exit code + short tail in your report.

If verification fails, the task is not done — report the failure and the evidence.
