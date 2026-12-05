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
import { fileURLToPath } from "node:url";
import { registerAll as regAll, probeClients } from "./lib/clients.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const CATALOG = process.env.CATALOG_DIR || path.join(ROOT, "catalog");
const OVERLAY = process.env.OVERLAY_DIR || path.join(os.homedir(), ".agent-stack-tiny", "overlay");
const STATE = process.env.STATE_DIR || path.join(os.homedir(), ".agent-stack-tiny", "state");
const UI_FILE = path.join(ROOT, "ui", "index.html");
const VERSION = "0.1.0-tiny";
const PORT = parseInt(process.env.PORT || "666", 10);
const HOST = process.env.HOST || "127.0.0.1";
const TRANSPORT = (process.env.TRANSPORT || "http").toLowerCase();
const started = Date.now();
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
      return toolResult({ rss_mib: rss(), uptime_s: Math.round((Date.now() - started) / 1000), port: PORT, counts: { agents: c.agents.length, skills: c.skills.length, commands: c.commands.length, workflows: c.workflows.length } });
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
    case "overlay_status":
      mkdirp(OVERLAY);
      return toolResult({ overlay: OVERLAY, files: listDirs(OVERLAY).concat(listMd(OVERLAY)) });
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
    const r = callTool(name, args);
    return { jsonrpc: "2.0", id, result: r };
  }
  if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (method === "server/discover") return { jsonrpc: "2.0", id, result: { serverInfo: { name: "agent-stack-tiny", version: VERSION }, tools: tools().map((t) => t.name), agentCount: catalog().agents.length, skillCount: catalog().skills.length } };
  return { jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found: " + method } };
}

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS,DELETE" };

function metricsText() {
  const c = catalog();
  return JSON.stringify({ status: "ok", version: VERSION, port: PORT, host: HOST, transport: TRANSPORT, rss_mib: rss(), uptime_s: Math.round((Date.now() - started) / 1000), counts: { agents: c.agents.length, skills: c.skills.length, commands: c.commands.length, workflows: c.workflows.length, rules: c.rules.length }, overlay: OVERLAY, disabled: [...disabled] }, null, 2);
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
  if (pathname === "/logs" && req.method === "GET") {
    const p = path.join(STATE, "traces.jsonl");
    const t = read(p) || "";
    const lines = t.split("\n").filter(Boolean).slice(-100);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ lines }));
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
      const out = rpc(body);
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
  http.createServer(handle).listen(PORT, HOST, () => {
    console.error(`[tiny] HTTP http://${HOST}:${PORT}/mcp ui=/ui health=/health`);
  });
}
