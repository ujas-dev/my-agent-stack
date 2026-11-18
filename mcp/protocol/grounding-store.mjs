import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DEFAULT_DIR = process.env.AGENT_STACK_PROTOCOL_DIR || "/tmp/.agent/protocol";

function id(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(5).toString("hex")}`;
}

function hash(value) {
  return crypto.createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex");
}

function clone(value) { return JSON.parse(JSON.stringify(value)); }

export class GroundingStore {
  constructor(dir = DEFAULT_DIR) {
    this.dir = dir;
    this.sessions = new Map();
    this.evidence = new Map();
    this.benchmarks = new Map();
    this.submissions = new Map();
    fs.mkdirSync(this.dir, { recursive: true });
    this.load("sessions", this.sessions);
    this.load("evidence", this.evidence);
    this.load("benchmarks", this.benchmarks);
    this.load("submissions", this.submissions);
  }

  load(name, target) {
    const file = path.join(this.dir, `${name}.jsonl`);
    try {
      for (const line of fs.readFileSync(file, "utf8").split("\n").filter(Boolean)) {
        const value = JSON.parse(line);
        target.set(value.id, value);
      }
    } catch { /* empty or unavailable state starts cleanly */ }
  }

  append(name, value) {
    fs.appendFileSync(path.join(this.dir, `${name}.jsonl`), JSON.stringify(value) + "\n");
  }

  put(name, target, value) {
    target.set(value.id, value);
    this.append(name, value);
    return clone(value);
  }

  startSession(input) {
    const session = {
      id: id("gs"),
      request: input.request,
      request_hash: `sha256:${hash(input.request)}`,
      scope: input.scope || { deliverables: [], required_sections: [], forbidden_topics: [] },
      source_policy: input.source_policy || "captured-evidence-only",
      model: input.model || null,
      provider: input.provider || null,
      catalog_revision: input.catalog_revision || null,
      created_at: new Date().toISOString(),
      status: "open",
      checker_version: "grounding-v1",
    };
    return this.put("sessions", this.sessions, session);
  }

  getSession(sessionId) { return this.sessions.get(sessionId) || null; }

  registerEvidence(input, roots = []) {
    const session = this.getSession(input.session_id);
    if (!session) throw new Error("Unknown grounding session");
    let excerpt = input.excerpt || null;
    let contentHash = input.content_hash || null;
    if (input.kind === "repository_file" || input.kind === "repository_range") {
      let absolute;
      try { absolute = fs.realpathSync(path.resolve(input.locator)); }
      catch { throw new Error("Evidence path does not exist or is not readable"); }
      const realRoots = roots.map((root) => {
        try { return fs.realpathSync(path.resolve(root)); } catch { return path.resolve(root); }
      });
      // realpath on both sides so a symlink inside the catalog cannot escape it.
      if (!realRoots.some((root) => absolute === root || absolute.startsWith(root + path.sep))) {
        throw new Error("Evidence path is outside authorized roots");
      }
      if (!fs.statSync(absolute).isFile()) throw new Error("Evidence path is not a file");
      excerpt = fs.readFileSync(absolute, "utf8");
      contentHash = `sha256:${hash(excerpt)}`;
    }
    if (!excerpt && !contentHash) throw new Error("Evidence requires excerpt or content_hash");
    const evidence = {
      id: id("ev"), session_id: input.session_id, kind: input.kind,
      locator: input.locator, excerpt, content_hash: contentHash,
      authority: input.authority || "unclassified", captured_at: new Date().toISOString(),
    };
    return this.put("evidence", this.evidence, evidence);
  }

  getEvidence(evidenceId) { return this.evidence.get(evidenceId) || null; }

  submit(sessionId, input) {
    const session = this.getSession(sessionId);
    if (!session) throw new Error("Unknown grounding session");
    const failures = [];
    const seen = new Set();
    for (const claim of input.claims || []) {
      if (!claim.claim_id || seen.has(claim.claim_id)) failures.push(`duplicate or missing claim_id: ${claim.claim_id || "(missing)"}`);
      seen.add(claim.claim_id);
      if (!["observed", "inferred", "recommended", "unknown"].includes(claim.type)) failures.push(`${claim.claim_id}: invalid claim type`);
      const refs = claim.evidence_ids || [];
      if (["observed", "inferred"].includes(claim.type) && refs.length === 0) failures.push(`${claim.claim_id}: evidence required`);
      for (const evidenceId of refs) {
        const evidence = this.getEvidence(evidenceId);
        if (!evidence || evidence.session_id !== sessionId) failures.push(`${claim.claim_id}: unknown evidence ${evidenceId}`);
      }
      if (claim.type === "unknown" && !claim.reason) failures.push(`${claim.claim_id}: unknown claims require reason`);
      if (claim.type === "inferred" && !claim.inference) failures.push(`${claim.claim_id}: inferred claims require inference`);
    }
    const requested = session.scope?.deliverables || [];
    const addressed = new Set(input.scope_items || []);
    const missing = requested.filter((item) => !addressed.has(item));
    if (missing.length) failures.push(`missing scope items: ${missing.join(", ")}`);
    const verdict = failures.length ? "REVISE" : "PASS";
    const receipt = {
      id: id("receipt"), session_id: sessionId, gate: "grounding-and-scope",
      verdict, failures, answer_hash: `sha256:${hash(input.answer || "")}`,
      claim_count: (input.claims || []).length, checked_at: new Date().toISOString(), checker_version: "grounding-v1",
    };
    const submission = {
      id: id("submission"), session_id: sessionId, answer: input.answer,
      claims: input.claims || [], scope_items: input.scope_items || [],
      uncertainty: input.uncertainty || [], receipt_id: receipt.id,
      created_at: new Date().toISOString(),
    };
    this.put("submissions", this.submissions, submission);
    session.status = verdict === "PASS" ? "passed" : "needs_revision";
    session.last_receipt_id = receipt.id;
    this.put("sessions", this.sessions, session);
    return {
      receipt: clone(receipt), submission_id: submission.id,
      accepted_claims: failures.length ? 0 : (input.claims || []).length,
      missing_scope: missing,
      publishable_answer: verdict === "PASS" ? input.answer : null,
      release_rule: "Only publish publishable_answer when receipt.verdict is PASS.",
    };
  }

  release(sessionId) {
    const session = this.getSession(sessionId);
    if (!session) throw new Error("Unknown grounding session");
    const submission = [...this.submissions.values()].reverse().find((item) => item.session_id === sessionId);
    if (!submission) throw new Error("No answer submission for grounding session");
    const receipt = session.last_receipt_id ? { id: session.last_receipt_id, verdict: session.status === "passed" ? "PASS" : "REVISE" } : null;
    if (!receipt || receipt.verdict !== "PASS") return { released: false, reason: "The latest answer has not passed the grounding gate.", receipt };
    return { released: true, answer: submission.answer, receipt, submission_id: submission.id };
  }

  registerBenchmark(input) {
    const benchmark = {
      id: id("bench"), name: input.name, manifest: input.manifest,
      baseline_revision: input.baseline_revision || null, candidate_revision: input.candidate_revision || null,
      created_at: new Date().toISOString(), cases: [], checker_version: "benchmark-v1",
    };
    return this.put("benchmarks", this.benchmarks, benchmark);
  }

  recordBenchmarkCase(benchmarkId, input) {
    const benchmark = this.benchmarks.get(benchmarkId);
    if (!benchmark) throw new Error("Unknown benchmark");
    if (!input.case_id || !Number.isInteger(input.attempt) || !input.model || !input.provider || !input.result) throw new Error("Benchmark case requires case_id, integer attempt, model, provider, and result");
    benchmark.cases.push({ ...input, recorded_at: new Date().toISOString() });
    this.put("benchmarks", this.benchmarks, benchmark);
    return { recorded: true, benchmark_id: benchmarkId, case_count: benchmark.cases.length };
  }

  reportBenchmark(benchmarkId) {
    const benchmark = this.benchmarks.get(benchmarkId);
    if (!benchmark) throw new Error("Unknown benchmark");
    const byCase = new Map();
    for (const item of benchmark.cases) {
      if (!byCase.has(item.case_id)) byCase.set(item.case_id, []);
      byCase.get(item.case_id).push(item);
    }
    const cases = [...byCase.values()];
    const first = cases.filter((runs) => runs.some((run) => run.attempt === 1));
    const passedFirst = first.filter((runs) => runs.find((run) => run.attempt === 1)?.result === "pass").length;
    const passedAny = cases.filter((runs) => runs.some((run) => run.result === "pass")).length;
    const completeAndAllPass = cases.filter((runs) => runs.length > 1 && runs.every((run) => run.result === "pass")).length;
    return {
      benchmark_id: benchmarkId, cases: cases.length, attempts: benchmark.cases.length,
      pass_at_1: first.length ? passedFirst / first.length : null,
      pass_at_k: cases.length ? passedAny / cases.length : null,
      pass_pow_k: cases.length ? completeAndAllPass / cases.length : null,
      missing_metadata: benchmark.cases.filter((run) => !run.model || !run.provider || !run.catalog_revision).length,
      promotion_verdict: cases.length && passedAny === cases.length && !benchmark.cases.some((run) => !Array.isArray(run.grader_receipts) || run.grader_receipts.length === 0) ? "PROMOTE" : "HOLD",
    };
  }
}

export { hash };
