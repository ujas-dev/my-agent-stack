#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { GroundingStore } from "./protocol/grounding-store.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-stack-protocol-"));
const store = new GroundingStore(dir);
const session = store.startSession({ request: "What does the server expose?", scope: { deliverables: ["answer"] } });
const evidence = store.registerEvidence({ session_id: session.id, kind: "user_provided", locator: "fixture", excerpt: "The server exposes tools." });
const valid = store.submit(session.id, { answer: "The server exposes tools.", claims: [{ claim_id: "c1", text: "The server exposes tools.", type: "observed", evidence_ids: [evidence.id] }], scope_items: ["answer"] });
assert.equal(valid.receipt.verdict, "PASS");
assert.equal(valid.publishable_answer, "The server exposes tools.");
assert.equal(store.release(session.id).released, true);
const invalid = store.submit(session.id, { answer: "Maybe.", claims: [{ claim_id: "c2", text: "Maybe.", type: "observed", evidence_ids: [] }], scope_items: [] });
assert.equal(invalid.receipt.verdict, "REVISE");
assert.equal(store.release(session.id).released, false);
const benchmark = store.registerBenchmark({ name: "protocol", manifest: { cases: ["one"] }, baseline_revision: "base", candidate_revision: "candidate" });
store.recordBenchmarkCase(benchmark.id, { case_id: "one", attempt: 1, model: "test-model", provider: "test-provider", catalog_revision: "catalog", result: "pass", grader_receipts: ["grade-1"] });
const report = store.reportBenchmark(benchmark.id);
assert.equal(report.pass_at_1, 1);
assert.equal(report.pass_at_k, 1);
assert.equal(report.promotion_verdict, "PROMOTE");
const held = store.registerBenchmark({ name: "protocol-hold", manifest: { cases: ["one"] } });
store.recordBenchmarkCase(held.id, { case_id: "one", attempt: 1, model: "test-model", provider: "test-provider", catalog_revision: "catalog", result: "pass", grader_receipts: [] });
assert.equal(store.reportBenchmark(held.id).promotion_verdict, "HOLD");
console.log("protocol tests passed");
