---
name: evidence-claims
description: Label every claim as observed, inferred, recommended, or unknown. Observed needs a file or command. Inferred needs a reason. Unknown needs why. Never present inferred as observed.
---

# Evidence-claims

Every statement the server makes about the repo, a test, or a run must carry a label:

- **observed** — backed by a file path, command, or command output you actually ran. Example: "`node test.mjs` passed, exit 0, 19 tools."
- **inferred** — reasoned from observed facts, with the reason stated. Example: "RSS will rise ~5 MiB if we add a bundled browser (inferred: Chromium RSS baseline)."
- **recommended** — a suggestion, not a fact. Example: "I recommend adding a `clients` writer for Cursor."
- **unknown** — you don't know, with why. Example: "unknown — the client's web tool quota wasn't reported."

Never present an inferred claim as observed. When the user asks "did you run it?", the answer must be a command + exit code + output tail, or "I did not run it."
