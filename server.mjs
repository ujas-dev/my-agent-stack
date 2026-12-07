#!/usr/bin/env node
/**
 * Tiny MCP server — Node stdlib only (no npm).
 * TRANSPORT=http PORT=666 HOST=127.0.0.1
 * CATALOG_DIR, OVERLAY_DIR, STATE_DIR, DISABLED_PACKS
 */
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { registerAll as regAll, probeClients } from "./lib/clients.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const CATALOG = process.env.CATALOG_DIR || path.join(ROOT, "catalog");
const OVERLAY = process.env.OVERLAY_DIR || path.join(os.homedir(), ".agent-stack-tiny", "overlay");
const STATE = process.env.STATE_DIR || path.join(os.homedir(), ".agent-stack-tiny", "state");
const UI_FILE = path.join(ROOT, "ui", "index.html");
const VERSION = "0.1.0-tiny";
const PORT = parseInt(process.env.PORT || "9999", 10);
const HOST = process.env.HOST || "127.0.0.1";
const TRANSPORT = (process.env.TRANSPORT || "http").toLowerCase();
const started = Date.now();
const PID = process.pid;
const METRIC_WINDOW = 180;
const metricSamples = [];
function sampleMetrics() {
  const mem = process.memoryUsage();
  metricSamples.push({
    t: Date.now(),
    cpu: cpuPercent(),
    rss: rss(),
    heap: Math.round(mem.heapUsed / 1048576),
    heapTotal: Math.round(mem.heapTotal / 1048576),
    external: Math.round(mem.external / 1048576),
  });
  if (metricSamples.length > METRIC_WINDOW) metricSamples.shift();
}
const disabled = new Set(String(process.env.DISABLED_PACKS || "").split(",").map((s) => s.trim()).filter(Boolean));

function mkdirp(p) { fs.mkdirSync(p, { recursive: true }); }
function read(p) { try { return fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""); } catch { return null; } }
function safeJoin(root, ...parts) {
  const base = path.resolve(root);
  const t = path.resolve(root, ...parts);
  return t === base || t.startsWith(base + path.sep) ? t : null;
}
function parseFm(content) {
  const m = content?.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!m) return { data: {}, body: content || "" };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const x = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (x) data[x[1]] = x[2].replace(/^['"]|['"]$/g, "");
  }
  return { data, body: content.slice(m[0].length) };
}
function listMd(dir) {
  try { return fs.readdirSync(dir).filter((f) => f.endsWith(".md") || f.endsWith(".yaml") || f.endsWith(".yml")).sort(); }
  catch { return []; }
}
function listDirs(dir) {
  try { return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(); }
  catch { return []; }
}

function loadKind(kind) {
  const rows = new Map();
  const ingest = (base, source) => {
    if (kind === "skill") {
      for (const name of listDirs(path.join(base, "skills"))) {
        if (disabled.has("skill:" + name) || disabled.has(name)) continue;
        const fp = path.join(base, "skills", name, "SKILL.md");
        const c = read(fp); if (!c) continue;
        const { data } = parseFm(c);
        rows.set(name, { kind, name, description: data.description || "", path: fp, source });
      }
    } else if (kind === "agent" || kind === "command" || kind === "rule") {
      const folder = kind === "agent" ? "agents" : kind === "command" ? "commands" : "rules";
      const ext = ".md";
      for (const f of listMd(path.join(base, folder)).filter((x) => x.endsWith(ext))) {
        const name = f.replace(/\.md$/, "");
        if (disabled.has(kind + ":" + name) || disabled.has(name)) continue;
        const fp = path.join(base, folder, f);
        const c = read(fp); if (!c) continue;
        const { data } = parseFm(c);
        rows.set(name, { kind, name, description: data.description || "", path: fp, source });
      }
    } else if (kind === "workflow") {
      for (const f of listMd(path.join(base, "workflows"))) {
        const name = f.replace(/\.(yaml|yml)$/, "");
        if (disabled.has("workflow:" + name) || disabled.has(name)) continue;
        const fp = path.join(base, "workflows", f);
        const c = read(fp); if (!c) continue;
        const m = c.match(/^description:\s*(.*)$/m);
        rows.set(name, { kind, name, description: (m && m[1]) || "", path: fp, source });
      }
    }
  };
  ingest(CATALOG, "core");
  ingest(OVERLAY, "overlay");
  return [...rows.values()];
}

function catalog() {
  return {
    agents: loadKind("agent"),
    skills: loadKind("skill"),
    commands: loadKind("command"),
    rules: loadKind("rule"),
    workflows: loadKind("workflow"),
  };
}

function getBody(kind, name) {
  const k = kind === "agents" ? "agent" : kind === "skills" ? "skill" : kind === "commands" ? "command" : kind === "workflows" ? "workflow" : kind === "rules" ? "rule" : kind;
  const row = loadKind(k).find((r) => r.name === name);
  if (!row) return null;
  return { ...row, body: read(row.path) };
}

function classify(q) {
  const t = (q || "").toLowerCase();
  if (/\b(fix|bug|error|crash|broken)\b/.test(t)) return { mode: "FIX", workflow: "fix-defect", skills: ["tdd-loop", "evidence-claims", "minimal-diff"] };
  if (/\b(review|verify|audit|check)\b/.test(t)) return { mode: "VERIFY", workflow: "verify-loop", skills: ["evidence-claims", "verify-before-done", "destructive-guard"] };
  if (/\b(improve|skill-forger|self-improve)\b/.test(t)) return { mode: "PIPELINE", workflow: "improve-harness", skills: ["self-improve-protocol", "user-overlay"] };
  if (/\b(build|implement|add|create|feature|refactor)\b/.test(t) || t.length > 180) return { mode: "PIPELINE", workflow: "spec-to-code", skills: ["spec-to-tasks", "tdd-loop", "minimal-diff", "verify-before-done"] };
  return { mode: "SOLO", workflow: "accuracy-gate", skills: ["route-and-plan", "token-budget", "evidence-claims"] };
}

function search(q, limit = 12) {
  const cat = catalog();
  const tokens = [...new Set((q || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2))];
  const all = [...cat.agents, ...cat.skills, ...cat.commands, ...cat.workflows, ...cat.rules];
  const scored = [];
  for (const row of all) {
    const hay = (row.name + " " + row.description).toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (row.name === tok) score += 50;
      else if (row.name.includes(tok)) score += 20;
      if (hay.includes(tok)) score += 4;
    }
    if (score) scored.push({ ...row, score });
  }
  return scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, limit);
}

function rss() {
  try {
    const t = fs.readFileSync("/proc/self/status", "utf8");
    const m = t.match(/VmRSS:\s+(\d+)/);
    return m ? Math.round(Number(m[1]) / 1024) : null;
  } catch { return null; }
}
function cpuPct() {
  try {
    const t = fs.readFileSync("/proc/stat", "utf8");
    const m = t.match(/^cpu\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/);
    if (!m) return null;
    const total = Number(m[1]) + Number(m[2]) + Number(m[3]) + Number(m[4]);
    const idle = Number(m[4]);
    return { total, idle };
  } catch { return null; }
}
let _cpuPrev = null;
function cpuPercent() {
  const cur = cpuPct();
  if (!cur || !_cpuPrev) { _cpuPrev = cur; return 0; }
  const totalDelta = cur.total - _cpuPrev.total;
  const idleDelta = cur.idle - _cpuPrev.idle;
  _cpuPrev = cur;
  if (totalDelta <= 0) return 0;
  return Math.round(((totalDelta - idleDelta) / totalDelta) * 100);
}

function appendTrace(rec) {
  mkdirp(STATE);
  fs.appendFileSync(path.join(STATE, "traces.jsonl"), JSON.stringify({ ts: new Date().toISOString(), ...rec }) + "\n");
}

function tools() {
  return [
    { name: "route_user_query", description: "Triage the full user text. Call FIRST. Do not omit words." },
    { name: "auto_orchestrate", description: "Plan: mode, workflow, agents, skills. Index only." },
    { name: "auto_orchestrate_execute", description: "Plan plus bounded bodies of selected packs." },
    { name: "search_catalog", description: "Ranked search over core + overlay names." },
    { name: "list_packs", description: "List agents, skills, commands, workflows, rules (index)." },
    { name: "get_pack", description: "Load one body by kind and name." },
    { name: "compress_context", description: "Return a short index instead of full bodies." },
    { name: "echo_instruction", description: "Echo the user text so nothing is dropped." },
    { name: "guardrail_check", description: "Map an action to charter clauses." },
    { name: "get_guardrails", description: "Binding charter text." },
    { name: "health_check", description: "Status, version, port, rss." },
    { name: "metrics", description: "RSS MiB, uptime, catalog counts." },
    { name: "server_stats", description: "CPU %, RSS, heap, uptime, port, transport, counts, node version." },
    { name: "pack_add", description: "Add a new pack (agent/skill/command/workflow/rule/guardrail/script) to overlay. Inputs: kind, name, description, body." },
    { name: "pack_remove", description: "Remove a pack from overlay. Inputs: kind, name." },
    { name: "pack_list_detail", description: "List all packs with full details including descriptions and sources." },
    { name: "trace_read", description: "Read trace events from state/traces.jsonl." },
    { name: "trace_clear", description: "Clear all trace events." },
    { name: "loop_capture", description: "Append a trace event." },
    { name: "improve_propose", description: "Propose an overlay skill from traces. Does not apply." },
    { name: "overlay_add", description: "Write a user pack into the overlay directory." },
    { name: "overlay_status", description: "Overlay path and files." },
    { name: "pack_enable", description: "Re-enable a previously disabled pack name." },
    { name: "pack_disable", description: "Hide a pack name from the index this process." },
    { name: "client_snippet", description: "MCP snippet for a named coding client." },
  ];
}

const CLIENTS = {
  hermes: { file: "~/.hermes/config.yaml", shape: "mcp_servers.agent-stack-tiny.url" },
  opencode: { file: "~/.config/opencode/opencode.jsonc", shape: "mcp.agent-stack-tiny" },
  cursor: { file: "~/.cursor/mcp.json", shape: "mcpServers" },
  "claude-code": { file: "~/.claude.json", shape: "mcpServers" },
  copilot: { file: "<workspace>/.vscode/mcp.json", shape: "servers" },
  windsurf: { file: "~/.codeium/windsurf/mcp_config.json", shape: "mcpServers" },
  continue: { file: "~/.continue/config.json", shape: "experimental.modelContextProtocolServers" },
  "codex-cli": { file: "~/.codex/config.toml", shape: "[mcp_servers.agent-stack-tiny]" },
  kilo: { file: "mcp_settings.json", shape: "mcp" },
  grok: { file: "(document schema when public)", shape: "http url" },
  xkcode: { file: "(document schema when public)", shape: "http url" },
  "command-code": { file: "(document schema when public)", shape: "http url" },
};

function toolResult(obj, isError = false) {
  return { content: [{ type: "text", text: typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) }], isError };
}

function callTool(name, args = {}) {
  const cat = catalog();
  const query = String(args.query || args.request || args.text || args.instruction || "");
  switch (name) {
    case "echo_instruction":
      return toolResult({ verbatim: query, note: "Use this exact text; do not drop clauses." });
    case "route_user_query": {
      const c = classify(query);
      appendTrace({ tool: name, mode: c.mode });
      return toolResult({ ...c, verbatim: query, next: c.mode === "SOLO" ? "answer with evidence-claims" : "auto_orchestrate_execute" });
    }
    case "auto_orchestrate": {
      const c = classify(query);
      const hits = search(query, 8);
      return toolResult({
        ...c,
        verbatim: query,
        agents: ["orchestrator", ...hits.filter((h) => h.kind === "agent").map((h) => h.name)].slice(0, 6),
        required_skills: [...new Set(["route-and-plan", "token-budget", ...c.skills])],
        suggested: hits.map((h) => h.kind + ":" + h.name),
      });
    }
    case "auto_orchestrate_execute": {
      const c = classify(query);
      const maxChars = Math.min(Math.max(Number(args.max_chars) || 24000, 4000), 80000);
      const skillNames = [...new Set([...(args.skills || c.skills), "route-and-plan"])];
      const bodies = [];
      let used = 0;
      for (const s of skillNames) {
        const b = getBody("skill", s);
        if (!b?.body) continue;
        if (used + b.body.length > maxChars) { bodies.push({ name: s, omitted: true }); continue; }
        bodies.push({ name: s, body: b.body });
        used += b.body.length;
      }
      const wf = getBody("workflow", args.workflow || c.workflow);
      const g = read(path.join(CATALOG, "guardrails.md"));
      return toolResult({
        ...c,
        verbatim: query,
        bundle_chars: used,
        skills: bodies,
        workflow: wf ? { name: wf.name, body: wf.body } : null,
        guardrails: g,
        ready_to_use_prompt: `Mode ${c.mode}. Query (verbatim):\n${query}\nFollow ${c.workflow}. Use only listed packs.`,
      });
    }
    case "search_catalog":
      return toolResult({ results: search(query || args.q, Number(args.limit) || 12) });
    case "list_packs":
      return toolResult({
        counts: { agents: cat.agents.length, skills: cat.skills.length, commands: cat.commands.length, workflows: cat.workflows.length, rules: cat.rules.length },
        agents: cat.agents.map((r) => r.name),
        skills: cat.skills.map((r) => r.name),
        commands: cat.commands.map((r) => r.name),
        workflows: cat.workflows.map((r) => r.name),
        rules: cat.rules.map((r) => r.name),
        overlay: OVERLAY,
      });
    case "get_pack": {
      const kind = String(args.kind || "skill");
      const n = String(args.name || "");
      const b = getBody(kind, n);
      if (!b) return toolResult({ error: "not found", kind, name: n }, true);
      return toolResult(b);
    }
    case "compress_context":
      return toolResult({
        instruction: "Index only. Call get_pack for a name you need.",
        skills: cat.skills.map((s) => s.name + " — " + s.description).slice(0, 40),
        agents: cat.agents.map((s) => s.name),
      });
    case "get_guardrails":
      return toolResult(read(path.join(CATALOG, "guardrails.md")) || "");
    case "guardrail_check": {
      const action = String(args.action || "");
      const hits = [];
      if (/secret|token|password|key/i.test(action)) hits.push("charter-1-secrets");
      if (/rm\s+-rf|drop table|force.push|migrate/i.test(action)) hits.push("charter-2-destructive");
      if (/instagram|linkedin|youtube|post\b/i.test(action)) hits.push("charter-3-social-write-only");
      if (/trade|broker|order/i.test(action)) hits.push("charter-4-paper-default");
      return toolResult({ action, hits, confirm: hits.includes("charter-2-destructive") });
    }
    case "health_check":
      return toolResult({ status: "ok", version: VERSION, transport: TRANSPORT, port: PORT, host: HOST, rss_mib: rss(), uptime_s: Math.round((Date.now() - started) / 1000) });
    case "metrics": {
      const c = catalog();
      const mem = process.memoryUsage();
      return toolResult({ rss_mib: rss(), cpu_pct: cpuPercent(), heap_mib: Math.round(mem.heapUsed / 1048576), heap_total_mib: Math.round(mem.heapTotal / 1048576), uptime_s: Math.round((Date.now() - started) / 1000), port: PORT, counts: { agents: c.agents.length, skills: c.skills.length, commands: c.commands.length, workflows: c.workflows.length, rules: c.rules.length }, node: process.version });
    }
    case "server_stats": {
      const c = catalog();
      const mem = process.memoryUsage();
      return toolResult({ status: "ok", version: VERSION, port: PORT, host: HOST, transport: TRANSPORT, rss_mib: rss(), cpu_pct: cpuPercent(), heap_mib: Math.round(mem.heapUsed / 1048576), heap_total_mib: Math.round(mem.heapTotal / 1048576), uptime_s: Math.round((Date.now() - started) / 1000), counts: { agents: c.agents.length, skills: c.skills.length, commands: c.commands.length, workflows: c.workflows.length, rules: c.rules.length }, overlay: OVERLAY, disabled: [...disabled], node: process.version, platform: process.platform, arch: process.arch });
    }
    case "pack_add": {
      const kind = String(args.kind || "").trim();
      const n = String(args.name || "").replace(/[^a-z0-9._-]/gi, "");
      const desc = String(args.description || "");
      const body = String(args.body || "");
      if (!kind || !n || !body) return toolResult({ error: "kind, name, body required" }, true);
      const validKinds = ["agent", "skill", "command", "workflow", "rule", "guardrail", "script"];
      if (!validKinds.includes(kind)) return toolResult({ error: "kind must be one of " + validKinds.join(", ") }, true);
      mkdirp(OVERLAY);
      let dest;
      if (kind === "skill") { dest = path.join(OVERLAY, "skills", n, "SKILL.md"); mkdirp(path.dirname(dest)); }
      else if (kind === "workflow") { dest = path.join(OVERLAY, "workflows", n + ".yaml"); mkdirp(path.join(OVERLAY, "workflows")); }
      else if (kind === "guardrail") { dest = path.join(OVERLAY, "guardrails.md"); }
      else if (kind === "script") { dest = path.join(OVERLAY, "scripts", n + ".sh"); mkdirp(path.join(OVERLAY, "scripts")); }
      else { const folder = kind === "agent" ? "agents" : kind === "command" ? "commands" : "rules"; dest = path.join(OVERLAY, folder, n + ".md"); mkdirp(path.join(OVERLAY, folder)); }
      const checked = safeJoin(OVERLAY, path.relative(OVERLAY, dest));
      if (!checked) return toolResult({ error: "path" }, true);
      fs.writeFileSync(checked, body);
      if (kind === "script") { try { fs.chmodSync(checked, 0o755); } catch { /* best effort */ } }
      return toolResult({ written: checked, name: n, kind, size: body.length });
    }
    case "pack_remove": {
      const kind = String(args.kind || "").trim();
      const n = String(args.name || "").replace(/[^a-z0-9._-]/gi, "");
      if (!kind || !n) return toolResult({ error: "kind and name required" }, true);
      const validKinds = ["agent", "skill", "command", "workflow", "rule", "guardrail", "script"];
      if (!validKinds.includes(kind)) return toolResult({ error: "kind must be one of " + validKinds.join(", ") }, true);
      let targets = [];
      if (kind === "guardrail") targets.push(path.join(OVERLAY, "guardrails.md"));
      else if (kind === "script") targets.push(path.join(OVERLAY, "scripts", n + ".sh"));
      else if (kind === "skill") targets.push(path.join(OVERLAY, "skills", n));
      else if (kind === "workflow") targets.push(path.join(OVERLAY, "workflows", n + ".yaml"));
      else { const folder = kind === "agent" ? "agents" : kind === "command" ? "commands" : "rules"; targets.push(path.join(OVERLAY, folder, n + ".md")); }
      let removed = 0;
      for (const t of targets) { if (fs.existsSync(t)) { fs.rmSync(t, { recursive: true, force: true }); removed++; } }
      return toolResult({ removed, kind, name: n });
    }
    case "pack_list_detail": {
      const c = catalog();
      const all = [];
      for (const a of c.agents) all.push({ ...a, kind: "agent" });
      for (const s of c.skills) all.push({ ...s, kind: "skill" });
      for (const co of c.commands) all.push({ ...co, kind: "command" });
      for (const w of c.workflows) all.push({ ...w, kind: "workflow" });
      for (const r of c.rules) all.push({ ...r, kind: "rule" });
      return toolResult({ packs: all, total: all.length, overlay: OVERLAY });
    }
    case "trace_read": {
      const p = path.join(STATE, "traces.jsonl");
      const t = read(p) || "";
      const lines = t.split("\n").filter(Boolean);
      return toolResult({ traces: lines, count: lines.length, path: p });
    }
    case "trace_clear": {
      const p = path.join(STATE, "traces.jsonl");
      fs.writeFileSync(p, "");
      return toolResult({ cleared: true, path: p });
    }
    case "loop_capture":
      appendTrace({ tool: "loop_capture", loop_id: args.loop_id, step_id: args.step_id, outcome: args.outcome });
      return toolResult({ recorded: true });
    case "improve_propose": {
      const traces = read(path.join(STATE, "traces.jsonl")) || "";
      const n = traces.split("\n").filter(Boolean).length;
      const name = "gap-" + Date.now().toString(36);
      const body = `---\nname: ${name}\ndescription: Proposed from ${n} traces. Edit before enable.\n---\n\n# ${name}\n\nFill the capability gap the traces show. Keep this file original. User must overlay_add.\n`;
      return toolResult({ proposed_name: name, kind: "skill", body, apply: "overlay_add", traces: n });
    }
    case "overlay_status": {
      mkdirp(OVERLAY);
      const files = [];
      (function walk(d) {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
          const p = path.join(d, e.name);
          if (e.isDirectory()) walk(p); else files.push(path.relative(OVERLAY, p));
        }
      })(OVERLAY);
      files.sort();
      return toolResult({ overlay: OVERLAY, files });
    }
    case "overlay_add": {
      const kind = String(args.kind || "skill");
      const n = String(args.name || "").replace(/[^a-z0-9._-]/gi, "");
      if (!n) return toolResult({ error: "name required" }, true);
      const body = String(args.body || "");
      if (body.length > 200000) return toolResult({ error: "too large" }, true);
      mkdirp(OVERLAY);
      let dest;
      if (kind === "skill") { dest = path.join(OVERLAY, "skills", n, "SKILL.md"); mkdirp(path.dirname(dest)); }
      else {
        const folder = kind === "agent" ? "agents" : kind === "command" ? "commands" : kind === "rule" ? "rules" : "workflows";
        mkdirp(path.join(OVERLAY, folder));
        dest = path.join(OVERLAY, folder, n + (kind === "workflow" ? ".yaml" : ".md"));
      }
      const checked = safeJoin(OVERLAY, path.relative(OVERLAY, dest));
      if (!checked) return toolResult({ error: "path" }, true);
      fs.writeFileSync(checked, body);
      return toolResult({ written: checked, name: n, kind });
    }
    case "pack_disable": {
      const n = String(args.name || "");
      if (n) disabled.add(n);
      return toolResult({ disabled: [...disabled] });
    }
    case "pack_enable": {
      const n = String(args.name || "");
      disabled.delete(n);
      return toolResult({ disabled: [...disabled] });
    }
    case "client_snippet": {
      const id = String(args.client || "hermes");
      const url = `http://${HOST}:${PORT}/mcp`;
      return toolResult({ client: id, known: CLIENTS[id] || CLIENTS.grok, url, snippet: { "agent-stack-tiny": { url, headers: { Accept: "application/json, text/event-stream" } } } });
    }
    default:
      return toolResult({ error: "unknown tool " + name }, true);
  }
}

function rpc(body) {
  const id = body?.id ?? 1;
  const method = body?.method;
  if (method === "initialize") {
    return { jsonrpc: "2.0", id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "agent-stack-tiny", version: VERSION }, instructions: "Call route_user_query or auto_orchestrate FIRST with the full user text. Do not drop words. Use compress_context before loading many packs. Overlay is for user-added packs." } };
  }
  if (method === "notifications/initialized" || method === "notifications/cancelled") return null;
  if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: tools().map((t) => ({ name: t.name, description: t.description, inputSchema: { type: "object", additionalProperties: true } })) } };
  if (method === "tools/call") {
    const name = body.params?.name;
    const args = body.params?.arguments || {};
    try {
      const r = callTool(name, args);
      return { jsonrpc: "2.0", id, result: r };
    } catch (e) {
      return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: JSON.stringify({ error: String((e && e.message) || e) }) }], isError: true } };
    }
  }
  if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (method === "server/discover") return { jsonrpc: "2.0", id, result: { serverInfo: { name: "agent-stack-tiny", version: VERSION }, tools: tools().map((t) => t.name), agentCount: catalog().agents.length, skillCount: catalog().skills.length } };
  return { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found: " + method } };
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS,DELETE" };

function metricsText() {
  const c = catalog();
  const mem = process.memoryUsage();
  return JSON.stringify({ status: "ok", version: VERSION, port: PORT, host: HOST, transport: TRANSPORT, rss_mib: rss(), cpu_pct: cpuPercent(), heap_mib: Math.round(mem.heapUsed / 1048576), heap_total_mib: Math.round(mem.heapTotal / 1048576), uptime_s: Math.round((Date.now() - started) / 1000), counts: { agents: c.agents.length, skills: c.skills.length, commands: c.commands.length, workflows: c.workflows.length, rules: c.rules.length }, overlay: OVERLAY, disabled: [...disabled], node: process.version, home: os.homedir(), source: ROOT }, null, 2);
}

function diskInfo() {
  try {
    const out = spawnSync("df", ["-Pk", ROOT], { encoding: "utf8" }).stdout.trim().split("\n");
    const parts = out[out.length - 1].trim().split(/\s+/);
    return { total_mib: Math.round(Number(parts[1]) / 1024), used_mib: Math.round(Number(parts[2]) / 1024), free_mib: Math.round(Number(parts[3]) / 1024), use_pct: parts[4] };
  } catch { return null; }
}

function gitInfo() {
  const dir = fs.existsSync(path.join(ROOT, ".git")) ? ROOT : null;
  if (!dir) return { repo: false, reason: "not a git checkout" };
  const run = (args) => { try { return spawnSync("git", ["-C", dir, ...args], { encoding: "utf8" }).stdout.trim(); } catch { return ""; } };
  const branch = run(["rev-parse", "--abbrev-ref", "HEAD"]);
  const sha = run(["rev-parse", "--short", "HEAD"]);
  const status = run(["status", "--porcelain"]);
  const remote = run(["remote", "get-url", "origin"]);
  let behind = null, ahead = null;
  try {
    const counts = spawnSync("git", ["-C", dir, "rev-list", "--left-right", "--count", "HEAD...@{u}"], { encoding: "utf8" }).stdout.trim().split(/\s+/);
    ahead = Number(counts[0]); behind = Number(counts[1]);
  } catch { /* no upstream */ }
  return { repo: true, dir, branch, sha, dirty: status.length > 0, changed: status.split("\n").filter(Boolean).length, remote, ahead, behind };
}

function gitUpdate() {
  const info = gitInfo();
  if (!info.repo) return toolResult({ ok: false, error: "not a git checkout" }, true);
  const pull = spawnSync("git", ["-C", ROOT, "pull", "--ff-only"], { encoding: "utf8" });
  const out = (pull.stdout || "") + (pull.stderr || "");
  const ok = pull.status === 0;
  if (ok) setTimeout(() => { try { process.kill(PID, "SIGTERM"); } catch { /* */ } }, 400);
  return toolResult({ ok, output: out.slice(-4000) }, !ok);
}

function handle(req, res) {
  let pathname = "/";
  try { pathname = new URL(req.url || "/", "http://localhost").pathname; } catch { pathname = (req.url || "/").split("?")[0]; }
  if (pathname.length > 1 && pathname.endsWith("/")) pathname = pathname.slice(0, -1);
  for (const [k, v] of Object.entries(CORS)) res.setHeader(k, v);
  if (req.method === "OPTIONS") { res.writeHead(204, CORS); res.end(); return; }

  if (pathname === "/health" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", version: VERSION, transport: TRANSPORT, port: PORT }));
    return;
  }
  if ((pathname === "/metrics" || pathname === "/status") && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(metricsText());
    return;
  }
  if (pathname === "/stats" && req.method === "GET") {
    const c = catalog();
    const mem = process.memoryUsage();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", version: VERSION, port: PORT, host: HOST, transport: TRANSPORT, rss_mib: rss(), cpu_pct: cpuPercent(), heap_mib: Math.round(mem.heapUsed / 1048576), heap_total_mib: Math.round(mem.heapTotal / 1048576), uptime_s: Math.round((Date.now() - started) / 1000), counts: { agents: c.agents.length, skills: c.skills.length, commands: c.commands.length, workflows: c.workflows.length, rules: c.rules.length }, overlay: OVERLAY, disabled: [...disabled], node: process.version, platform: process.platform, arch: process.arch, home: os.homedir(), source: ROOT }));
    return;
  }
  if (pathname === "/packs" && req.method === "GET") {
    const c = catalog();
    const all = [];
    for (const a of c.agents) all.push({ ...a, kind: "agent" });
    for (const s of c.skills) all.push({ ...s, kind: "skill" });
    for (const co of c.commands) all.push({ ...co, kind: "command" });
    for (const w of c.workflows) all.push({ ...w, kind: "workflow" });
    for (const r of c.rules) all.push({ ...r, kind: "rule" });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ packs: all, total: all.length, overlay: OVERLAY }));
    return;
  }
  if (pathname === "/logs" && req.method === "GET") {
    const p = path.join(STATE, "traces.jsonl");
    const t = read(p) || "";
    const lines = t.split("\n").filter(Boolean).slice(-100);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ lines }));
    return;
  }
  if (pathname === "/config" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ port: PORT, host: HOST, transport: TRANSPORT, catalog: CATALOG, overlay: OVERLAY, state: STATE, home: os.homedir(), source: ROOT, version: VERSION, disabled: [...disabled] }));
    return;
  }
  if (pathname === "/catalog" && req.method === "GET") {
    const c = catalog();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      agents: c.agents.map((x) => ({ name: x.name, description: x.description, source: x.source })),
      skills: c.skills.map((x) => ({ name: x.name, description: x.description, source: x.source })),
      commands: c.commands.map((x) => ({ name: x.name, description: x.description, source: x.source })),
      workflows: c.workflows.map((x) => ({ name: x.name, description: x.description, source: x.source })),
      rules: c.rules.map((x) => ({ name: x.name, description: x.description, source: x.source })),
      overlay: OVERLAY,
      disabled: [...disabled],
    }));
    return;
  }
  if (pathname === "/pack" && req.method === "GET") {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const kind = url.searchParams.get("kind");
    const name = url.searchParams.get("name");
    if (!kind || !name) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "kind and name required" }));
      return;
    }
    const p = getBody(kind, name);
    if (!p) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "pack not found" }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(p));
    return;
  }
  if (pathname === "/ui/pack" && req.method === "POST") {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
        const n = String(body.name || "");
        if (body.action === "disable" && n) disabled.add(n);
        if (body.action === "enable" && n) disabled.delete(n);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ disabled: [...disabled] }));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: String(e.message) }));
      }
    });
    return;
  }
  if (pathname === "/clients" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ clients: probeClients(), url: `http://${HOST}:${PORT}/mcp` }));
    return;
  }
  if (pathname === "/clients/register" && req.method === "POST") {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
      const results = regAll({ url: `http://${HOST}:${PORT}/mcp`, stdioArgs: [path.join(ROOT, "server.mjs")], only: body.clients || null });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ results, ok: results.every((r) => r.ok) }));
    });
    return;
  }
  // ---- desktop app API (v2) ----
  if (pathname === "/api/summary" && req.method === "GET") {
    const c = catalog();
    const mem = process.memoryUsage();
    const disk = diskInfo();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      status: "ok",
      version: VERSION,
      pid: PID,
      port: PORT,
      host: HOST,
      transport: TRANSPORT,
      uptime_s: Math.round((Date.now() - started) / 1000),
      started_at: started,
      rss_mib: rss(),
      cpu_pct: cpuPercent(),
      heap_mib: Math.round(mem.heapUsed / 1048576),
      heap_total_mib: Math.round(mem.heapTotal / 1048576),
      external_mib: Math.round(mem.external / 1048576),
      counts: { agents: c.agents.length, skills: c.skills.length, commands: c.commands.length, workflows: c.workflows.length, rules: c.rules.length, total: c.agents.length + c.skills.length + c.commands.length + c.workflows.length + c.rules.length },
      tools: tools().length,
      disabled: [...disabled],
      paths: { catalog: CATALOG, overlay: OVERLAY, state: STATE, source: ROOT, home: os.homedir() },
      node: process.version,
      platform: process.platform,
      arch: process.arch,
      disk,
    }));
    return;
  }
  if (pathname === "/api/metrics" && req.method === "GET") {
    sampleMetrics();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ window: METRIC_WINDOW, samples: metricSamples, now: Date.now() }));
    return;
  }
  if (pathname === "/api/tools" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ total: tools().length, tools: tools().map((t, i) => ({ ...t, index: i + 1 })) }));
    return;
  }
  if (pathname === "/api/packs" && req.method === "GET") {
    const c = catalog();
    const all = [];
    for (const a of c.agents) all.push({ ...a, kind: "agent" });
    for (const s of c.skills) all.push({ ...s, kind: "skill" });
    for (const co of c.commands) all.push({ ...co, kind: "command" });
    for (const w of c.workflows) all.push({ ...w, kind: "workflow" });
    for (const r of c.rules) all.push({ ...r, kind: "rule" });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ total: all.length, overlay: OVERLAY, packs: all }));
    return;
  }
  if (pathname === "/api/pack" && req.method === "GET") {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const kind = url.searchParams.get("kind");
    const name = url.searchParams.get("name");
    if (!kind || !name) { res.writeHead(400, { "Content-Type": "application/json" }); res.end(JSON.stringify({ error: "kind and name required" })); return; }
    const p = getBody(kind, name);
    if (!p) { res.writeHead(404, { "Content-Type": "application/json" }); res.end(JSON.stringify({ error: "pack not found" })); return; }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(p));
    return;
  }
  if (pathname === "/api/clients" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ clients: probeClients(), url: `http://${HOST}:${PORT}/mcp`, stdio: [path.join(ROOT, "server.mjs")] }));
    return;
  }
  if (pathname === "/api/guardrails" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ body: read(path.join(CATALOG, "guardrails.md")) || "" }));
    return;
  }
  if (pathname === "/api/git" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(gitInfo()));
    return;
  }
  if (pathname === "/api/logs" && req.method === "GET") {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const n = Math.min(Number(url.searchParams.get("n")) || 200, 2000);
    const file = path.join(STATE, "server.log");
    const alt = path.join(path.dirname(STATE), "logs", "server.log");
    const target = fs.existsSync(file) ? file : alt;
    const text = read(target) || "";
    const lines = text.split("\n").filter(Boolean);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ file: target, total: lines.length, lines: lines.slice(-n) }));
    return;
  }
  if (pathname === "/api/traces" && req.method === "GET") {
    const p = path.join(STATE, "traces.jsonl");
    const text = read(p) || "";
    const lines = text.split("\n").filter(Boolean);
    const parsed = lines.map((l) => { try { return JSON.parse(l); } catch { return { raw: l }; } });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ total: parsed.length, file: p, traces: parsed.slice(-300) }));
    return;
  }
  if (pathname === "/api/activity" && req.method === "GET") {
    const p = path.join(STATE, "traces.jsonl");
    const text = read(p) || "";
    const lines = text.split("\n").filter(Boolean);
    const events = [];
    for (const l of lines) { try { events.push(JSON.parse(l)); } catch { /* skip malformed */ } }
    const byMode = {}, byTool = {}, hourly = {};
    for (const e of events) {
      if (e.mode) byMode[e.mode] = (byMode[e.mode] || 0) + 1;
      if (e.tool) byTool[e.tool] = (byTool[e.tool] || 0) + 1;
      if (typeof e.ts === "string" && e.ts.length >= 13) { const h = e.ts.slice(11, 13); hourly[h] = (hourly[h] || 0) + 1; }
    }
    const hours = [];
    for (let i = 0; i < 24; i++) { const hh = String(i).padStart(2, "0"); hours.push({ hour: hh, count: hourly[hh] || 0 }); }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ total: events.length, byMode, byTool, hourly: hours, recent: events.slice(-40) }));
    return;
  }
  if (pathname === "/api/action" && req.method === "POST") {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      let body = {};
      try { body = JSON.parse(Buffer.concat(chunks).toString() || "{}"); } catch { /* ignore */ }
      const action = String(body.action || "");
      let result = null;
      if (action === "pack_add") result = callTool("pack_add", body.args || {});
      else if (action === "pack_remove") result = callTool("pack_remove", body.args || {});
      else if (action === "pack_enable") result = callTool("pack_enable", body.args || {});
      else if (action === "pack_disable") result = callTool("pack_disable", body.args || {});
      else if (action === "client_register") {
        const results = regAll({ url: `http://${HOST}:${PORT}/mcp`, stdioArgs: [path.join(ROOT, "server.mjs")], only: (body.args && body.args.clients) || null, uninstall: !!(body.args && body.args.uninstall) });
        result = toolResult({ results, ok: results.every((r) => r.ok) });
      }
      else if (action === "trace_clear") result = callTool("trace_clear", {});
      else if (["route_user_query","auto_orchestrate","auto_orchestrate_execute","search_catalog","compress_context","improve_propose","echo_instruction","guardrail_check"].includes(action)) result = callTool(action, body.args || {});
      else if (action === "server_stop") { result = toolResult({ stopping: true }); setTimeout(() => { try { process.kill(PID, "SIGTERM"); } catch { /* */ } }, 150); }
      else if (action === "server_restart") { result = toolResult({ restarting: true }); setTimeout(() => { try { process.kill(PID, "SIGTERM"); } catch { /* */ } }, 150); }
      else if (action === "git_update") result = gitUpdate();
      else { res.writeHead(400, { "Content-Type": "application/json" }); res.end(JSON.stringify({ ok: false, error: "unknown action " + action })); return; }
      const text = result && result.content && result.content[0] ? result.content[0].text : "";
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: !(result && result.isError), action, result: text }));
    });
    return;
  }
  if ((pathname === "/ui" || pathname === "/ui/index.html") && req.method === "GET") {
    const html = read(UI_FILE) || "<p>ui missing</p>";
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(html);
    return;
  }
  if ((pathname === "/mcp" || pathname === "/") && req.method === "DELETE") {
    res.writeHead(204, CORS); res.end(); return;
  }
  if ((pathname === "/mcp" || pathname === "/") && req.method === "POST") {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      let body;
      try { body = JSON.parse(Buffer.concat(chunks).toString() || "{}"); }
      catch { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })); return; }
      let out;
      try { out = rpc(body); }
      catch (e) { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify({ jsonrpc: "2.0", id: body?.id ?? null, error: { code: -32603, message: "Internal error: " + ((e && e.message) || e) } })); return; }
      if (!out) { res.writeHead(202); res.end(); return; }
      res.writeHead(200, { "Content-Type": "application/json", "Accept": "application/json, text/event-stream" });
      res.end(JSON.stringify(out));
    });
    return;
  }
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "not found" }));
}

if (TRANSPORT === "stdio") {
  const rl = await import("node:readline");
  const inp = rl.createInterface({ input: process.stdin });
  inp.on("line", (line) => {
    if (!line.trim()) return;
    try {
      const out = rpc(JSON.parse(line));
      if (out) process.stdout.write(JSON.stringify(out) + "\n");
    } catch (e) {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: String(e.message) } }) + "\n");
    }
  });
  console.error("[tiny] stdio ready");
} else {
  mkdirp(STATE); mkdirp(OVERLAY);
  const server = http.createServer(handle);
  server.listen(PORT, HOST, () => {
    console.error(`[tiny] HTTP http://${HOST}:${PORT}/mcp ui=/ui health=/health`);
  });
  sampleMetrics();
  const sampler = setInterval(sampleMetrics, 2000);
  sampler.unref();
}
