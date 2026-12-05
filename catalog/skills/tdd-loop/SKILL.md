---
name: tdd-loop
description: Failing test first, then minimal code, then refactor. Watch the test fail for the right reason. Do not add behavior the test does not require. Paste real test output.
---

# TDD-loop

Write code test-first:

1. **Red:** write a failing test for the one behavior you're adding. Run it — confirm it fails for the right reason.
2. **Green:** write the minimal code to make the test pass. Nothing more.
3. **Refactor:** clean up only if all tests still pass. No behavior change in refactor.
4. **Paste real output:** command, exit code, tail of test output. Never claim "tests pass" without running them.

If a test requires behavior not in the approved task, stop and ask — don't add scope.
