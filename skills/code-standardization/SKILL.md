---
name: code-standardization
description: Standardize code files after modification. Enforces final newline, removes trailing/auto-inserted whitespace, normalizes line endings, trims blank lines, and ensures consistent basic formatting without changing behavior. Use after edits, before commit, or as a cleanup pass on any source file.
metadata:
  origin: ECC
  license: MIT
---

# Code Standardization

Standardize code files after modification. This is a mechanical, behavior-preserving cleanup pass. It does not rename symbols, rewrite logic, or change semantics.

## When to Use
- After any file modification
- Before commit/PR
- When files have inconsistent line endings, missing final newlines, or trailing whitespace
- As a cleanup pass on AI-generated or edited code

## What It Does
1. **Final newline**: ensure exactly one newline at EOF
2. **Trailing whitespace**: remove spaces/tabs at end of lines
3. **Line endings**: normalize to LF (`\n`)
4. **Blank lines**: trim excessive consecutive blank lines (max 2)
5. **Indentation**: normalize leading whitespace to spaces or tabs per project convention (default: spaces)
6. **BOM**: remove UTF-8 BOM if present
7. **Empty file**: ensure empty files contain a single newline

## What It Does NOT Do
- Rename symbols
- Rewrite logic
- Change behavior
- Modify strings or comments semantically
- Add or remove code lines

## Process
1. Read file as binary/text
2. Apply mechanical transformations
3. Verify file parses/compiles if language is known
4. Report changes made

## Safety
- All changes are whitespace/formatting only
- No code logic is altered
- Reversible via git diff
- Run after tests/lint/typecheck pass