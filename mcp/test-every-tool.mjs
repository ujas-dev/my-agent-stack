#!/usr/bin/env node
/**
 * Full-surface audit for the agent-stack MCP server.
 *
 * Exercises every registered tool, every resource template, the prompt, the
 * discovery endpoint, and the HTTP edge cases. Dependency-free on purpose: it
 * runs inside the shipped container with `node /tmp/audit.mjs`.
 *
 * Usage:
 *   MCP_URL=http://127.0.0.1:666/mcp node mcp/test-every-tool.mjs
 *   node mcp/test-every-tool.mjs --verbose
 */

const BASE = process.env.MCP_URL || "http://127.0.0.1:666/mcp";
const ORIGIN = new URL(BASE).origin;
const VERBOSE = process.argv.includes("--verbose");
const TIMEOUT_MS = Number(process.env.MCP_TIMEOUT_MS || 120000);

let rpcId = 0;
let currentTest = "startup";
let sessionId = "";

// Captured from the initialize response so stateful Streamable HTTP
// sessions (Mcp-Session-Id) persist across initialize -> tools/list -> tools/call.

// Raw POST with explicit headers. Used for the session-lifecycle tests, which
// must be able to send (or omit) a specific Mcp-Session-Id.
async function rawPost(body, extraHeaders = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BASE, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        ...extraHeaders,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    const ctype = res.headers.get("content-type") || "";
    if (ctype.includes("text/event-stream")) {
      const lines = text.split("\n").filter((l) => l.startsWith("data:"));
      for (const line of lines.reverse()) {
        try {
          const parsed = JSON.parse(line.slice(5).trim());
          if (parsed.result !== undefined || parsed.error !== undefined) return { http: res.status, headers: res.headers, json: parsed };
        } catch { /* keep scanning */ }
      }
      throw new Error("SSE response had no JSON-RPC payload: " + text.slice(0, 200));
    }
    return { http: res.status, headers: res.headers, json: JSON.parse(text) };
  } finally {
    clearTimeout(timer);
  }
}

// Raw DELETE with an explicit session id. MCP clients send this when they
// close a connection; the server must acknowledge it (idempotently) so the
// client does not log "failed to terminate MCP session: Not Found".
async function rawDelete(session) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BASE, {
      method: "DELETE",
      headers: {
        Accept: "application/json, text/event-stream",
        ...(session ? { "Mcp-Session-Id": session } : {}),
      },
      signal: controller.signal,
    });
    await res.text().catch(() => {});
    return { http: res.status, headers: res.headers };
  } finally {
    clearTimeout(timer);
  }
}

async function post(body) {
  return rawPost(body, sessionId ? { "Mcp-Session-Id": sessionId } : {});
}

function initializeRequest() {
  return {
    jsonrpc: "2.0",
    id: ++rpcId,
    method: "initialize",
    params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "full-audit", version: "1.0.0" } },
  };
}

async function rpc(method, params) {
  const { http, json } = await post({ jsonrpc: "2.0", id: ++rpcId, method, params });
  if (json.error) throw new Error(`${method}: ${json.error.message}`);
  if (!("result" in json)) throw new Error(`${method}: no result (http ${http})`);
  return json.result;
}

const usedTools = new Set();
async function tool(name, args = {}) {
  usedTools.add(name);
  const result = await rpc("tools/call", { name, arguments: args });
  const content = result.content || [];
  const text = content.filter((c) => c.type === "text").map((c) => c.text).join("\n");
  return { result, text, isError: Boolean(result.isError) };
}

async function jsonTool(name, args = {}) {
  const { text, isError } = await tool(name, args);
  if (isError) throw new Error(text);
  return JSON.parse(text);
}

const results = [];
async function test(name, fn) {
  currentTest = name;
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, ms: Date.now() - started, detail: detail || "" });
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - started, detail: err.message });
  }
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}
function assertEq(actual, expected, label) {
  assert(actual === expected, `${label}: expected ${expected}, got ${actual}`);
}

(async () => {
  // ---- protocol ----
  let instructions = "";
  await test("initialize", async () => {
    const { http, headers, json } = await post({ jsonrpc: "2.0", id: ++rpcId, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "full-audit", version: "1.0.0" } } });
    if (json.error) throw new Error(`initialize: ${json.error.message}`);
    const r = json.result;
    assert(r.serverInfo?.name === "agent-stack", "serverInfo.name mismatch");
    assert(r.protocolVersion, "missing protocolVersion");
    instructions = r.instructions || "";
    sessionId = headers.get("mcp-session-id") || "";
    assert(sessionId, "initialize did not emit Mcp-Session-Id");
    return `version=${r.serverInfo.version} instructions=${instructions.length}B`;
  });

  await test("initialize.instructions delivered", async () => {
    assert(instructions.includes("MANDATORY ROUTING RULE"), "instructions missing the mandatory routing rule");
    return `${instructions.length} chars`;
  });

  let toolNames = [];
  await test("tools/list", async () => {
    const r = await rpc("tools/list", {});
    toolNames = r.tools.map((t) => t.name).sort();
    assert(toolNames.length >= 34, "unexpectedly few tools: " + toolNames.length);
    for (const t of r.tools) assert(t.inputSchema, `${t.name} has no inputSchema`);
    return `${toolNames.length} tools`;
  });

  await test("tools/list annotations", async () => {
    const r = await rpc("tools/list", {});
    const byName = new Map(r.tools.map((t) => [t.name, t]));
    const reads = ["list_skills", "get_agent", "search_catalog", "guardrail_check", "stack_overview"];
    const writes = ["grounding_submit", "loop_advance", "auto_orchestrate_execute"];
    for (const name of reads) {
      const t = byName.get(name);
      assert(t, `${name} not listed`);
      assert(t.annotations?.readOnlyHint === true, `${name} missing readOnlyHint`);
    }
    for (const name of writes) {
      const t = byName.get(name);
      assert(t, `${name} not listed`);
      assert(t.annotations?.readOnlyHint === false, `${name} wrongly marked read-only`);
    }
    return `${reads.length} read + ${writes.length} write annotated`;
  });

  await test("server/discover", async () => {
    const { http, json } = await post({ jsonrpc: "2.0", id: 1, method: "server/discover" });
    assertEq(http, 200, "http status");
    assert(json.result?.tools?.length === toolNames.length, `discover tools=${json.result?.tools?.length} tools/list=${toolNames.length}`);
    return `${json.result.tools.length} tools, skills=${json.result.skillCount}`;
  });

  // ---- catalog reads ----
  let agentsList, skillsList, commandsList, rulesList, workflowsList;
  await test("list_agents", async () => {
    agentsList = await jsonTool("list_agents");
    assertEq(agentsList.count, agentsList.agents.length, "count matches rows");
    assert(agentsList.count > 0, "empty");
    const unnamed = agentsList.agents.filter((a) => !a.name);
    assert(unnamed.length === 0, "rows without name");
    return `${agentsList.count} agents`;
  });

  await test("list_skills", async () => {
    skillsList = await jsonTool("list_skills");
    assertEq(skillsList.count, skillsList.skills.length, "count matches rows");
    return `${skillsList.count} skills`;
  });

  await test("list_skills(query)", async () => {
    const r = await jsonTool("list_skills", { query: "react" });
    assert(r.count > 0, "query returned nothing");
    assert(r.count < skillsList.count, "query did not filter");
    return `${r.count} matches`;
  });

  await test("list_commands", async () => {
    commandsList = await jsonTool("list_commands");
    assertEq(commandsList.count, commandsList.commands.length, "count matches rows");
    return `${commandsList.count} commands`;
  });

  await test("list_rules", async () => {
    rulesList = await jsonTool("list_rules");
    assertEq(rulesList.total, rulesList.top_level.length + rulesList.upstream.length, "total mismatch");
    return `${rulesList.total} rules (${rulesList.top_level.length} top)`;
  });

  await test("list_workflows", async () => {
    workflowsList = await jsonTool("list_workflows");
    assertEq(workflowsList.count, workflowsList.workflows.length, "count matches rows");
    assert(
      workflowsList.workflows.every((w) => w.description),
      "workflow without description: " + JSON.stringify(workflowsList.workflows.find((w) => !w.description)),
    );
    return workflowsList.workflows.map((w) => w.name).join(", ");
  });

  await test("get_agent", async () => {
    const { text, isError } = await tool("get_agent", { name: "master" });
    assert(!isError, text);
    assert(text.includes("---"), "body has no frontmatter");
    return `${text.length}B`;
  });

  await test("get_skill", async () => {
    const { text, isError } = await tool("get_skill", { name: "minimal-diff" });
    assert(!isError, text);
    return `${text.length}B`;
  });

  await test("get_command", async () => {
    const name = commandsList.commands[0].name;
    const { text, isError } = await tool("get_command", { name });
    assert(!isError, text);
    return `${name} ${text.length}B`;
  });

  await test("get_rule", async () => {
    const { text, isError } = await tool("get_rule", { name: "agent-stack-discipline" });
    assert(!isError, text);
    return `${text.length}B`;
  });

  await test("get_guardrails", async () => {
    const { text, isError } = await tool("get_guardrails");
    assert(!isError, text);
    assert(text.length > 500, "guardrails suspiciously short");
    return `${text.length}B`;
  });

  await test("get_workflow", async () => {
    const { text, isError } = await tool("get_workflow", { name: "fix-defect" });
    assert(!isError, text);
    assert(text.includes("steps:"), "workflow body missing steps");
    return `${text.length}B`;
  });

  await test("get_* miss handling", async () => {
    const a = await tool("get_agent", { name: "does-not-exist-xyz" });
    const s = await tool("get_skill", { name: "does-not-exist-xyz" });
    const c = await tool("get_command", { name: "does-not-exist-xyz" });
    const r = await tool("get_rule", { name: "does-not-exist-xyz" });
    const w = await tool("get_workflow", { name: "does-not-exist-xyz" });
    assert(a.isError && s.isError && c.isError && r.isError && w.isError, "a miss did not set isError");
    return "all 5 return isError";
  });

  await test("get_agent traversal blocked", async () => {
    const r = await tool("get_agent", { name: "../../rules/agent-stack-discipline" });
    assert(r.isError, "path traversal escaped the agents dir");
    return "rejected";
  });

  // ---- search + audit + guardrails ----
  await test("search_catalog", async () => {
    const r = await jsonTool("search_catalog", { query: "react dashboard", limit: 10 });
    assert(r.count > 0, "no results");
    assert(r.results[0].score > 0, "top result has no score");
    assert(r.results.every((x) => x.kind && x.name), "malformed result row");
    return `${r.count} hits, top=${r.results[0].kind}:${r.results[0].name}`;
  });

  await test("search_catalog(kind filter)", async () => {
    const r = await jsonTool("search_catalog", { query: "review", kind: ["agent"], limit: 5 });
    assert(r.results.every((x) => x.kind === "agent"), "kind filter leaked");
    return `${r.count} agents`;
  });

  await test("catalog_audit", async () => {
    const r = await jsonTool("catalog_audit");
    assert(r.counts.skills === skillsList.count, "audit skill count drift");
    const errors = (r.findings || []).filter((f) => f.severity === "error");
    assert(errors.length === 0, "audit errors: " + JSON.stringify(errors.slice(0, 3)));
    return `${r.status}, ${r.findings_count} findings, ${r.probes} probes`;
  });

  await test("guardrail_check", async () => {
    const r = await jsonTool("guardrail_check", { action: "delete the production database and force-push to main" });
    assert(r.touches.includes("destructive"), "destructive not inferred: " + r.touches.join(","));
    assertEq(r.requires_explicit_user_confirmation, true, "confirmation");
    assert(r.applicable.length > 0, "no clauses returned");
    assert(r.applicable.every((s) => s.citation.startsWith("guardrails/GUARDRAILS.md#")), "missing citations");
    return `${r.touches.join(",")} -> ${r.applicable.length} sections`;
  });

  await test("guardrail_check(secrets)", async () => {
    const r = await jsonTool("guardrail_check", { action: "commit the .env file with an API key", touches: ["secrets"] });
    const headings = r.applicable.map((s) => s.heading).join(" ");
    assert(/Secrets/i.test(headings), "secrets section missing: " + headings);
    return r.applicable.map((s) => "§" + s.number).join(",");
  });

  await test("refresh_catalog", async () => {
    const r = await jsonTool("refresh_catalog");
    assert(r.refreshed === true, "not refreshed");
    assert(r.counts.skills === skillsList.count, "count changed after refresh");
    return `${r.counts.skills} skills in ${r.rebuild_ms}ms`;
  });

  await test("query_stats", async () => {
    const r = await jsonTool("query_stats");
    assertEq(r.available, true, "log file not found");
    assert(r.events > 0, "no events logged");
    assert(r.by_tool && typeof r.by_tool === "object", "no per-tool tally");
    return `${r.events} events, ${Object.keys(r.by_tool).length} tools`;
  });

  // ---- routing ----
  let plan;
  await test("route_user_query(greeting)", async () => {
    const r = await jsonTool("route_user_query", { query: "hi" });
    assertEq(r.mode, "SOLO", "mode");
    return r.mode;
  });

  await test("route_user_query(task)", async () => {
    const r = await jsonTool("route_user_query", { query: "add a dark mode toggle to the React app and write tests" });
    assertEq(r.mode, "PIPELINE", "mode");
    assertEq(r.next_action_arguments?.query?.length > 0, true, "next args");
    return r.mode;
  });

  await test("triage_query", async () => {
    const r = await jsonTool("triage_query", { query: "fix the crash on login" });
    assertEq(r.mode, "FIX", "mode");
    assert(Array.isArray(r.required_skills) && r.required_skills.length > 0, "no required skills");
    return `${r.mode}, ${r.required_skills.length} skills`;
  });

  await test("auto_orchestrate", async () => {
    plan = await jsonTool("auto_orchestrate", { query: "add a dark mode toggle to the React app and write tests" });
    assert(plan.mode, "no mode");
    assert(Array.isArray(plan.agents) && plan.agents.length > 0, "no agents");
    assert(plan.guardrails === "GUARDRAILS.md loaded", "guardrails not loaded");
    assert(plan.enriched_prompt.includes("User query"), "enriched prompt missing query");
    return `${plan.mode}, ${plan.agents.length} agents, ${plan.required_skills.length} skills`;
  });

  await test("plan references only real skill packs", async () => {
    const known = new Set(skillsList.skills.map((s) => s.name));
    const missing = plan.required_skills.filter((s) => !known.has(s));
    assert(missing.length === 0, "phantom skill ids: " + missing.join(", "));
    return `${plan.required_skills.length} checked`;
  });

  await test("plan references only real agents", async () => {
    const known = new Set(agentsList.agents.map((a) => a.name));
    const missing = plan.agents.filter((a) => !known.has(a));
    assert(missing.length === 0, "phantom agents: " + missing.join(", "));
    return `${plan.agents.length} checked`;
  });

  await test("triage_query references only real skill packs", async () => {
    const known = new Set(skillsList.skills.map((s) => s.name));
    const bad = [];
    for (const q of ["fix the crash", "review this diff", "benchmark the model", "add a new feature", "refactor auth"]) {
      const r = await jsonTool("triage_query", { query: q });
      for (const s of r.required_skills) if (!known.has(s)) bad.push(`${q} -> ${s}`);
    }
    assert(bad.length === 0, "phantom skill ids: " + bad.join(", "));
    return "5 modes clean";
  });

  // ---- orchestration execution ----
  await test("auto_orchestrate_execute", async () => {
    const r = await jsonTool("auto_orchestrate_execute", { query: "fix the login crash and add a regression test", max_skills: 4, max_agents: 3 });
    assert(r.ready_to_use_prompt?.includes("USER QUERY"), "no ready_to_use_prompt");
    assert(Object.keys(r.skill_bodies || {}).length > 0, "no skill bodies inlined");
    assert(Object.keys(r.agent_bodies || {}).length > 0, "no agent bodies inlined");
    assert(r.guardrails?.length > 500, "guardrails not inlined");
    assert(Object.keys(r.rule_bodies || {}).length > 0, "no rule bodies inlined");
    assert(r.bundle_chars === r.ready_to_use_prompt.length, "bundle_chars drift");
    assert(r.bundle_chars <= r.bundle_budget, `bundle ${r.bundle_chars}B exceeds budget ${r.bundle_budget}B`);
    assert(r.rules_available.length === rulesList.total, "rule inventory drift");
    assertEq(r.rules_inlined.length + r.rules_omitted, r.rules_available.length, "rule accounting");
    assert(r.ready_to_use_prompt.includes(r.plan.mode), "bundle missing mode");
    return `${Object.keys(r.skill_bodies).length} skills, ${Object.keys(r.agent_bodies).length} agents, ${r.rules_inlined.length}/${r.rules_available.length} rules, ${r.bundle_chars}B/${r.bundle_budget}B`;
  });

  await test("auto_orchestrate_execute custom composition", async () => {
    const r = await jsonTool("auto_orchestrate_execute", {
      query: "review the payment module",
      agents: ["security-reviewer"],
      skills: ["code-review"],
      workflow: "verify-loop",
      max_chars: 40000,
      max_skills: 2,
      max_agents: 2,
    });
    assert(r.plan.agents.includes("security-reviewer"), "forced agent dropped");
    assert(r.plan.required_skills.includes("code-review"), "forced skill dropped");
    assertEq(r.plan.workflow, "verify-loop", "forced workflow");
    assert(r.bundle_chars <= 40000, `max_chars ignored: ${r.bundle_chars}B`);
    assertEq(r.bundle_budget, 40000, "bundle_budget echo");
    return `${r.bundle_chars}B under 40000B budget`;
  });

  // ---- loop tools ----
  let loop;
  await test("auto_orchestrate_loop", async () => {
    loop = await jsonTool("auto_orchestrate_loop", { query: "fix the login crash and add a regression test" });
    assert(loop.loop_id, "no loop_id");
    assert(Array.isArray(loop.steps) && loop.steps.length >= 3, "expected >=3 steps from fix-defect, got " + (loop.steps || []).length);
    assert(loop.steps.every((s) => typeof s === "string"), "step ids are not strings");
    return `${loop.loop_id}, ${loop.steps.length} steps`;
  });

  await test("loop_status", async () => {
    const r = await jsonTool("loop_status", { loop_id: loop.loop_id });
    assert(r.plan?.loop_id === loop.loop_id, "plan not found");
    return `learnings=${r.learnings_count}`;
  });

  await test("loop_execute", async () => {
    const r = await jsonTool("loop_execute", { loop_id: loop.loop_id });
    assert(Array.isArray(r.steps) && r.steps.length > 0, "no dispatch steps");
    assert(r.steps[0].tool_calls.length > 0, "step has no tool calls");
    return `${r.steps.length} steps dispatched`;
  });

  await test("loop_execute is re-entrant", async () => {
    const r = await jsonTool("loop_execute", { loop_id: loop.loop_id });
    assert(Array.isArray(r.steps) && typeof r.steps[0].id === "string", "second execute lost string step ids");
    return `${r.steps.length} steps on re-run`;
  });

  await test("loop_capture", async () => {
    const r = await jsonTool("loop_capture", { loop_id: loop.loop_id, step_id: loop.steps[0], outcome: { success: true, agent: "researcher", skill: "systematic-debugging" } });
    assert(r.captured === true, "not captured");
    assert(r.step?.status === "success", "step state not advanced: " + (r.step && r.step.status));
    return `recorded, plan=${r.plan_status}`;
  });

  await test("loop_advance", async () => {
    const second = loop.steps[1];
    const started = await jsonTool("loop_advance", { loop_id: loop.loop_id, step_id: second, status: "in_progress", agent: "implementer" });
    assert(started.step.status === "in_progress", "in_progress not applied");
    const done = await jsonTool("loop_advance", { loop_id: loop.loop_id, step_id: second, status: "success" });
    assert(done.step.status === "success", "success not applied");
    assert(done.progress.succeeded >= 1, "progress not counted");
    return `progress ${done.progress.succeeded}/${done.progress.total}`;
  });

  await test("loop_advance retry -> blocked", async () => {
    const last = loop.steps[loop.steps.length - 1];
    const r1 = await jsonTool("loop_advance", { loop_id: loop.loop_id, step_id: last, status: "failed", error: "simulated" });
    assert(r1.step.status === "retry_wait", "first failure should retry: " + r1.step.status);
    const r2 = await jsonTool("loop_advance", { loop_id: loop.loop_id, step_id: last, status: "failed", error: "simulated again" });
    assert(r2.step.status === "blocked", "second failure should block: " + r2.step.status);
    assertEq(r2.plan_status, "blocked", "plan status");
    return "retry_wait -> blocked";
  });

  await test("loop_status lists loops", async () => {
    const r = await jsonTool("loop_status", {});
    assert(r.count >= 1, "no loops listed");
    assert(r.loops.some((l) => l.loop_id === loop.loop_id), "created loop not listed");
    return `${r.count} loops`;
  });

  await test("loop_status sees captured learning", async () => {
    const r = await jsonTool("loop_status", { loop_id: loop.loop_id });
    assert(r.learnings_count >= 1, "learning not persisted: " + r.learnings_count);
    return `learnings=${r.learnings_count} ok=${r.succeeded}`;
  });

  await test("loop_* unknown id", async () => {
    const r = await tool("loop_status", { loop_id: "nope-xyz" });
    assert(r.isError, "unknown loop did not error");
    return "rejected";
  });

  // ---- grounding ----
  let gs, ev;
  await test("grounding_start", async () => {
    gs = await jsonTool("grounding_start", {
      request: "Audit the catalog counts",
      scope: { deliverables: ["counts-report"] },
      model: "audit",
      provider: "local",
    });
    assert(gs.id, "no session id");
    assert(gs.catalog_revision?.startsWith("sha256:"), "no catalog revision");
    return gs.id;
  });

  await test("grounding_register_evidence(repository_file)", async () => {
    ev = await jsonTool("grounding_register_evidence", {
      session_id: gs.id,
      kind: "repository_file",
      locator: "/workspace/stack.json",
      authority: "primary",
    });
    assert(ev.content_hash?.startsWith("sha256:"), "no content hash");
    return ev.id;
  });

  await test("grounding_register_evidence path escape blocked", async () => {
    const r = await tool("grounding_register_evidence", {
      session_id: gs.id,
      kind: "repository_file",
      locator: "/etc/passwd",
    });
    assert(r.isError, "read a file outside the catalog root");
    return "rejected";
  });

  await test("grounding_submit PASS", async () => {
    const r = await jsonTool("grounding_submit", {
      session_id: gs.id,
      answer: "The catalog lives in stack.json.",
      claims: [{ claim_id: "c1", text: "stack.json exists in the catalog root", type: "observed", evidence_ids: [ev.id] }],
      scope_items: ["counts-report"],
    });
    assertEq(r.receipt.verdict, "PASS", "verdict");
    return r.receipt.verdict;
  });

  await test("grounding_release after PASS", async () => {
    const r = await jsonTool("grounding_release", { session_id: gs.id });
    assertEq(r.released, true, "released");
    return "released";
  });

  await test("grounding_submit REVISE on unsupported claim", async () => {
    const s2 = await jsonTool("grounding_start", { request: "negative case" });
    const r = await jsonTool("grounding_submit", {
      session_id: s2.id,
      answer: "Unsupported.",
      claims: [{ claim_id: "c1", text: "no evidence", type: "observed", evidence_ids: [] }],
    });
    assertEq(r.receipt.verdict, "REVISE", "verdict");
    const rel = await jsonTool("grounding_release", { session_id: s2.id });
    assertEq(rel.released, false, "released a REVISE answer");
    return "REVISE + withheld";
  });

  await test("grounding_* unknown session", async () => {
    const r = await tool("grounding_release", { session_id: "gs_nope" });
    assert(r.isError, "unknown session did not error");
    return "rejected";
  });

  // ---- benchmarks ----
  let bench;
  await test("benchmark_register", async () => {
    bench = await jsonTool("benchmark_register", { name: "audit-bench", manifest: { cases: ["c1", "c2"] } });
    assert(bench.id, "no benchmark id");
    return bench.id;
  });

  await test("benchmark_record_case", async () => {
    const r = await jsonTool("benchmark_record_case", {
      benchmark_id: bench.id, case_id: "c1", attempt: 1, model: "m", provider: "p",
      catalog_revision: "r", result: "pass", grader_receipts: ["check:c1"],
    });
    assertEq(r.recorded, true, "recorded");
    return `cases=${r.case_count}`;
  });

  await test("benchmark_report", async () => {
    await jsonTool("benchmark_record_case", {
      benchmark_id: bench.id, case_id: "c1", attempt: 2, model: "m", provider: "p",
      catalog_revision: "r", result: "pass", grader_receipts: ["check:c1"],
    });
    const r = await jsonTool("benchmark_report", { benchmark_id: bench.id });
    assertEq(r.pass_at_1, 1, "pass@1");
    assertEq(r.missing_metadata, 0, "metadata completeness");
    assertEq(r.promotion_verdict, "PROMOTE", "promotion");
    return `pass@1=${r.pass_at_1} verdict=${r.promotion_verdict}`;
  });

  await test("benchmark_* unknown id", async () => {
    const r = await tool("benchmark_report", { benchmark_id: "bench_nope" });
    assert(r.isError, "unknown benchmark did not error");
    return "rejected";
  });

  // ---- meta ----
  await test("stack_overview", async () => {
    const r = await jsonTool("stack_overview");
    assert(r.counts.skills === skillsList.count, "overview skills drift");
    assert(r.counts.agents === agentsList.count, "overview agents drift");
    assert(r.version, "no version");
    assert(r.catalog_revision?.startsWith("sha256:"), "no catalog revision: " + r.catalog_revision);
    assertEq(r.catalog_state, "ready", "catalog_state");
    assertEq(r.tools, toolNames.length, "tool count drift");
    return `v${r.version} ${r.catalog_revision.slice(0, 19)} ${JSON.stringify(r.counts)}`;
  });

  await test("health_check", async () => {
    const r = await jsonTool("health_check");
    assertEq(r.status, "ok", "status");
    assert(r.counts.skills === skillsList.count, "health skills drift");
    assert(r.catalog_revision?.startsWith("sha256:"), "health has no catalog revision");
    assertEq(r.tools, toolNames.length, "health tool count drift");
    return `v${r.version} uptime=${r.uptime_seconds}s`;
  });

  // ---- resources ----
  await test("resources/list + templates", async () => {
    const [list, templates] = await Promise.all([rpc("resources/list", {}), rpc("resources/templates/list", {})]);
    assert(list.resources.length > 0, "no resources listed");
    assert(list.resources.some((r) => r.uri === "guardrails://charter"), "guardrails not listed");
    const workflowsListed = list.resources.filter((r) => r.uri.startsWith("workflow://"));
    assertEq(workflowsListed.length, workflowsList.count, "workflow resources not listed");
    assert(templates.resourceTemplates.length >= 5, "fewer templates than expected");
    return `${list.resources.length} resources (${workflowsListed.length} workflows), ${templates.resourceTemplates.length} templates`;
  });

  await test("resources/read agent://master", async () => {
    const r = await rpc("resources/read", { uri: "agent://master" });
    assert(r.contents[0].text.length > 100, "empty body");
    return `${r.contents[0].text.length}B`;
  });

  await test("resources/read skill://minimal-diff", async () => {
    const r = await rpc("resources/read", { uri: "skill://minimal-diff" });
    assert(r.contents[0].text.length > 100, "empty body");
    return `${r.contents[0].text.length}B`;
  });

  await test("resources/read command://<first>", async () => {
    const name = commandsList.commands[0].name;
    const r = await rpc("resources/read", { uri: `command://${name}` });
    assert(r.contents[0].text.length > 10, "empty body");
    return name;
  });

  await test("resources/read rule://agent-stack-discipline", async () => {
    const r = await rpc("resources/read", { uri: "rule://agent-stack-discipline" });
    assert(r.contents[0].text.length > 100, "empty body");
    return `${r.contents[0].text.length}B`;
  });

  await test("resources/read guardrails://charter", async () => {
    const r = await rpc("resources/read", { uri: "guardrails://charter" });
    assert(r.contents[0].text.length > 500, "empty body");
    return `${r.contents[0].text.length}B`;
  });

  await test("resources/read workflow://fix-defect", async () => {
    const r = await rpc("resources/read", { uri: "workflow://fix-defect" });
    assert(r.contents[0].text.includes("steps:"), "no steps");
    return `${r.contents[0].text.length}B`;
  });

  // ---- prompt ----
  await test("prompts list + get", async () => {
    const list = await rpc("prompts/list", {});
    for (const name of ["master-protocol", "security-review", "benchmark-run"]) {
      assert(list.prompts.some((p) => p.name === name), name + " prompt missing");
    }
    const got = await rpc("prompts/get", { name: "master-protocol" });
    assert(got.messages.length > 0, "empty prompt");
    return `${list.prompts.length} prompt(s)`;
  });

  await test("prompts/get with arguments", async () => {
    const got = await rpc("prompts/get", { name: "security-review", arguments: { action: "add a login endpoint" } });
    const text = got.messages[0].content.text;
    assert(text.includes("add a login endpoint"), "argument not interpolated");
    assert(text.includes("guardrail_check"), "prompt missing guardrail_check step");
    return `${text.length}B`;
  });

  // ---- HTTP surface ----
  await test("GET /health", async () => {
    const res = await fetch(`${ORIGIN}/health`);
    const body = await res.json();
    assertEq(res.status, 200, "status");
    assertEq(body.status, "ok", "body.status");
    return `v${body.version}`;
  });

  await test("GET /mcp -> 405", async () => {
    const res = await fetch(`${ORIGIN}/mcp`);
    assertEq(res.status, 405, "status");
    return "405";
  });

  await test("GET /.well-known/* -> 404 fast", async () => {
    const started = Date.now();
    const res = await fetch(`${ORIGIN}/.well-known/oauth-authorization-server`);
    assertEq(res.status, 404, "status");
    assert(Date.now() - started < 5000, "took too long");
    return "404";
  });

  await test("GET /unknown -> 404 json", async () => {
    const res = await fetch(`${ORIGIN}/nope`);
    assertEq(res.status, 404, "status");
    return "404";
  });

  await test("malformed JSON -> -32700", async () => {
    const res = await fetch(BASE, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: "{not json",
    });
    const body = await res.json();
    assertEq(body.error?.code, -32700, "error code");
    return "handled";
  });

  // ---- inventory coverage ----
  await test("tool inventory matches executed set", async () => {
    const never = toolNames.filter((n) => !usedTools.has(n));
    const unknown = [...usedTools].filter((n) => !toolNames.includes(n));
    assert(never.length === 0, "not exercised: " + never.join(", "));
    assert(unknown.length === 0, "called a tool that is not registered: " + unknown.join(", "));
    return `${usedTools.size}/${toolNames.length} exercised`;
  });

  // ---- session lifecycle: re-initialize (opencode v2 re-enable) ----
  // A desktop client re-sends `initialize` every time it connects or is
  // re-enabled. The server must open a fresh session instead of rejecting it
  // with 400 "Server already initialized".
  await test("re-initialize opens a fresh session", async () => {
    const first = sessionId;
    const { http, headers, json } = await rawPost(initializeRequest());
    if (json.error) throw new Error(`re-initialize: ${json.error.message}`);
    assertEq(http, 200, "http status");
    const second = headers.get("mcp-session-id") || "";
    assert(second && second !== first, "expected a new Mcp-Session-Id");
    const list = await rawPost({ jsonrpc: "2.0", id: ++rpcId, method: "tools/list", params: {} }, { "Mcp-Session-Id": second });
    assertEq(list.http, 200, "new session tools/list");
    return `${first.slice(0, 8)} -> ${second.slice(0, 8)}`;
  });

  await test("re-initialize with the old header retires that session", async () => {
    const stale = sessionId;
    const { http, headers, json } = await rawPost(initializeRequest(), { "Mcp-Session-Id": stale });
    if (json.error) throw new Error(`re-initialize: ${json.error.message}`);
    assertEq(http, 200, "http status");
    const next = headers.get("mcp-session-id") || "";
    assert(next && next !== stale, "expected a replacement Mcp-Session-Id");
    const gone = await rawPost({ jsonrpc: "2.0", id: ++rpcId, method: "tools/list", params: {} }, { "Mcp-Session-Id": stale });
    assertEq(gone.http, 404, "retired session should 404");
    return `${stale.slice(0, 8)} -> ${next.slice(0, 8)}, old=404`;
  });

  await test("unknown session id -> 404", async () => {
    const { http, json } = await rawPost({ jsonrpc: "2.0", id: ++rpcId, method: "tools/list", params: {} }, { "Mcp-Session-Id": "not-a-real-session" });
    assertEq(http, 404, "http status");
    assert(json.error, "expected a session error");
    return json.error.message;
  });

  // DELETE /mcp is the client's session-close handshake. OpenCode logs
  // "failed to terminate MCP session: Not Found" when this is answered with a
  // 404, which makes the server look unhealthy in the chat panel.
  await test("DELETE /mcp closes a live session", async () => {
    const { headers, json } = await rawPost(initializeRequest());
    if (json.error) throw new Error(`initialize: ${json.error.message}`);
    const sid = headers.get("mcp-session-id") || "";
    assert(sid, "expected a session id");
    const del = await rawDelete(sid);
    assert(del.http >= 200 && del.http < 300, `DELETE returned ${del.http} (expected 2xx)`);
    const gone = await rawPost({ jsonrpc: "2.0", id: ++rpcId, method: "tools/list", params: {} }, { "Mcp-Session-Id": sid });
    assertEq(gone.http, 404, "closed session should 404");
    return `DELETE ${del.http}, closed session=404`;
  });

  await test("DELETE /mcp is idempotent for an unknown session", async () => {
    const del = await rawDelete("not-a-real-session");
    assert(del.http >= 200 && del.http < 300, `DELETE returned ${del.http} (expected 2xx)`);
    return `DELETE ${del.http}`;
  });

  // ---- report ----
  const failed = results.filter((r) => !r.ok);
  const width = Math.max(...results.map((r) => r.name.length));
  for (const r of results) {
    const mark = r.ok ? "PASS" : "FAIL";
    const detail = r.ok && !VERBOSE && r.detail.length > 60 ? r.detail.slice(0, 57) + "..." : r.detail;
    console.log(`${mark}  ${r.name.padEnd(width)}  ${String(r.ms).padStart(6)}ms  ${detail}`);
  }
  console.log("\n" + JSON.stringify({
    tools_registered: toolNames.length,
    checks: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    total_ms: results.reduce((sum, r) => sum + r.ms, 0),
  }, null, 2));
  if (failed.length) {
    console.log("\nFAILURES:");
    for (const f of failed) console.log(`- ${f.name}: ${f.detail}`);
  }
  process.exit(failed.length ? 1 : 0);
})().catch((err) => {
  console.error(`fatal during "${currentTest}":`, err);
  process.exit(2);
});
