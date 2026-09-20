---
name: code-humanizer
description: Remove AI-generated artifacts from source code while preserving behavior. Use after AI-assisted edits, before commit, or whenever code looks eerily uniform, over-documented, or over-engineered. Targets comments, naming, structure, error handling, and idioms; no behavior drift.
metadata:
  origin: community
  source: https://github.com/MohabYasser2/code-humanizer
  license: MIT
  adapted: true
---

# Code Humanizer

Remove signs of AI-generated code so it reads as natural, human-written code, without changing behavior.

## When to Use
- After AI-assisted edits
- Before commit/PR
- Code looks over-documented, over-engineered, or too uniform
- Need to strip AI artifacts without changing logic

## Modes
- **Auto**: clean then humanize
- **Clean-only**: remove AI tells only
- **Additive**: inject human signals only

## Safety Tier
- **SAFE**: behavior-neutral edits (comments, whitespace in brace languages)
- **CONDITIONAL**: safe only if verified (renames, idiom swaps)
- **FLAG**: can change behavior or fail to compile (identifier typos, Python indentation changes)

## Subtractive Pass
Remove these AI tells:
1. Docstrings on trivial functions
2. Comments that restate code
3. Section banners and Step-N comments
4. Tutorial-voice comments
5. Emoji and print() narration
6. Placeholder comments
7. Uniform comment density
8. Verbose dictionary-style names
9. Generic names (data, result, process_data)
10. No short/idiomatic locals
11. Over-engineering for simple tasks
12. Excessive modularity / single-use helpers
13. {"status":"success",...} envelope returns
14. Eerie uniformity
15. Blanket try/except that swallows errors
16. Redundant defensive null/type checks
17. Useless type hints
18. Appended __main__ demo block
19. Markdown inside comments
20. Non-idiomatic verbosity (range(len(...)))
21. Dead and over-grouped imports
22. Hallucinated APIs / stale deps (audit-only)

## Injection Pass
Add human fingerprints:
- Casual comments (real dev working notes)
- Commented-out trial code and debug prints
- Formatting entropy (varied spacing)
- Idiomatic naming
- Evolution scars

## Process
1. Read file in full
2. Edit by hand (do not script)
3. Verify behavior (tests, type check, or parse)
4. Report failure-path changes explicitly
5. Deliver: rewritten code + summary of changes

## Comment Voice
- Casual, terse, lived-in
- No em-dashes, no emoji
- Why, not what
- Imperfect is okay (typos in comments only, never identifiers)