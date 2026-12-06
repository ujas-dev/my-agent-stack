#!/usr/bin/env node
/**
 * agent-stack tiny CLI — full native command set.
 * Zero npm. Node stdlib only.
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const ROOT = import.meta.dirname;
const HOME = os.homedir();

function locPath() { return path.join(HOME, ".config", "agent-stack-tiny", "install.json"); }
function readLoc() { try { return JSON.parse(fs.readFileSync(locPath(), "utf8")); } catch { return null; } }
function writeLoc(obj) {
  const p = locPath();
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + "\n");
}
function defaultHome() { return path.join(HOME, ".agent-stack-tiny"); }
function pkgVersion() {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version; }
  catch { return "0.1.0-tiny"; }
}
function alive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch { return false; }
}
function pidFile(home) { return path.join(home, "supervisor", "server.pid"); }
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function parse(argv) {
  const a = argv.slice(2);
  const kv = {}; const flags = new Set(); const rest = [];
  let cmd = "help";
  for (let i = 0; i < a.length; i++) {
    if (i === 0 && !a[i].startsWith("-")) { cmd = a[i]; continue; }
    if ((a[i] === "--dir" || a[i] === "--port" || a[i] === "--host" || a[i] === "--set") && a[i + 1]) {
      kv[a[i].slice(2)] = a[++i]; continue;
    }
    if (a[i].startsWith("--")) { flags.add(a[i]); rest.push(a[i]); continue; }
    rest.push(a[i]);
  }
  return { cmd, kv, flags, rest };
}

function resolve() {
  const loc = readLoc() || {};
  const home = process.env.AGENT_STACK_TINY_HOME || loc.home || defaultHome();
  const source = process.env.AGENT_STACK_TINY_SOURCE || loc.source || ROOT;
  const port = Number(process.env.PORT) || Number(loc.port) || 9999;
  const host = process.env.HOST || loc.host || "127.0.0.1";
  return { home, source, port, host, loc };
}

function get(pathName, r, timeout = 1500) {
  return new Promise((resolve) => {
    const req = http.get({ host: r.host, port: r.port, path: pathName, timeout }, (res) => {
      const c = []; res.on("data", (x) => c.push(x)); res.on("end", () => {
        try { resolve({ ok: res.statusCode === 200, body: JSON.parse(Buffer.concat(c).toString()) }); }
        catch { resolve({ ok: false, body: null }); }
      });
    });
    req.on("error", () => resolve({ ok: false, body: null }));
    req.on("timeout", () => { req.destroy(); resolve({ ok: false, body: null }); });
  });
}

async function start() {
  const r = resolve();
  fs.mkdirSync(path.join(r.home, "supervisor"), { recursive: true });
  fs.mkdirSync(path.join(r.home, "logs"), { recursive: true });
  fs.mkdirSync(path.join(r.home, "overlay"), { recursive: true });
  fs.mkdirSync(path.join(r.home, "state"), { recursive: true });
  const pf = pidFile(r.home);
  const old = Number(fs.existsSync(pf) ? fs.readFileSync(pf, "utf8") : 0);
  if (old && alive(old)) { console.log("already running pid", old); return; }
  if (old && !alive(old)) try { fs.unlinkSync(pf); } catch { /* */ }
  const log = fs.openSync(path.join(r.home, "logs", "server.log"), "a");
  const child = spawn(process.execPath, [path.join(r.source, "server.mjs")], {
    detached: true,
    stdio: ["ignore", log, log],
    env: {
      ...process.env,
      TRANSPORT: "http",
      PORT: String(r.port),
      HOST: r.host,
      CATALOG_DIR: path.join(r.source, "catalog"),
      OVERLAY_DIR: path.join(r.home, "overlay"),
      STATE_DIR: path.join(r.home, "state"),
    },
    cwd: r.source,
  });
  child.unref();
  fs.closeSync(log);
  fs.writeFileSync(pf, String(child.pid) + "\n");
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const h = await get("/health", r);
    if (h.ok) break;
    await sleep(80);
  }
  console.log("started", child.pid, `http://${r.host}:${r.port}/mcp`);
}

async function stop() {
  const r = resolve();
  const pf = pidFile(r.home);
  const pid = Number(fs.existsSync(pf) ? fs.readFileSync(pf, "utf8") : 0);
  if (!pid) { console.log("not running"); return; }
  if (!alive(pid)) { try { fs.unlinkSync(pf); } catch { /* */ } console.log("stopped stale-pid"); return; }
  try { process.kill(pid, "SIGTERM"); } catch { /* */ }
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline && alive(pid)) await sleep(50);
  if (alive(pid)) { try { process.kill(pid, "SIGKILL"); } catch { /* */ } }
  try { fs.unlinkSync(pf); } catch { /* */ }
  console.log("stopped", pid);
}

async function status() {
  const r = resolve();
  const pid = Number(fs.existsSync(pidFile(r.home)) ? fs.readFileSync(pidFile(r.home), "utf8") : 0);
  const health = await get("/health", r);
  console.log(JSON.stringify({
    running: !!(pid && alive(pid)),
    pid: pid && alive(pid) ? pid : null,
    stale: !!(pid && !alive(pid)),
    home: r.home,
    source: r.source,
    port: r.port,
    host: r.host,
    health: health.ok ? health.body : null,
    url: `http://${r.host}:${r.port}/mcp`,
  }, null, 2));
}

function logs() {
  const r = resolve();
  const f = path.join(r.home, "logs", "server.log");
  if (!fs.existsSync(f)) { console.error("no log at " + f); process.exitCode = 1; return; }
  const n = 80;
  const lines = fs.readFileSync(f, "utf8").split("\n");
  console.log(lines.slice(Math.max(0, lines.length - n)).join("\n"));
}

async function doctor() {
  const r = resolve();
  const pid = Number(fs.existsSync(pidFile(r.home)) ? fs.readFileSync(pidFile(r.home), "utf8") : 0);
  const health = await get("/health", r);
  const loc = readLoc();
  let disk = "n/a";
  try {
    const df = spawnSync("df", ["-Pk", r.home], { encoding: "utf8" }).stdout.trim().split("\n").pop();
    disk = Math.round(Number(df.trim().split(/\s+/)[3]) / 1024) + " MiB free";
  } catch { /* */ }
  const skills = fs.existsSync(path.join(r.source, "catalog", "skills"))
    ? fs.readdirSync(path.join(r.source, "catalog", "skills")).length : 0;
  const logf = path.join(r.home, "logs", "server.log");
  const checks = [
    ["node", Number(process.versions.node.split(".")[0]) >= 18, process.version],
    ["home", fs.existsSync(r.home), r.home],
    ["source", fs.existsSync(path.join(r.source, "server.mjs")), r.source],
    ["catalog", skills >= 16, skills + " skills"],
    ["pid", !!(pid && alive(pid)), pid || "none"],
    ["health", health.ok, health.ok ? JSON.stringify(health.body) : "down"],
    ["port", true, String(r.port)],
    ["locator", !!loc, locPath()],
    ["logs", fs.existsSync(logf) || fs.existsSync(path.join(r.home, "logs")), logf],
    ["disk", true, disk],
    ["wrapper", fs.existsSync(path.join(HOME, ".local", "bin", "agent-stack")), "~/.local/bin/agent-stack"],
  ];
  let fail = 0;
  for (const [name, ok, detail] of checks) {
    if (!ok) fail++;
    console.log((ok ? "✓" : "✗") + "  " + name.padEnd(12) + " " + detail);
  }
  console.log("clients:");
  for (const c of probeClients()) {
    const mark = c.registered ? "✓" : (c.config_present ? "·" : " ");
    console.log("  " + mark + " " + c.client.padEnd(14) + (c.registered ? " registered" : c.config_present ? " config exists, not registered" : " no config yet"));
  }
  if (fail) process.exitCode = 1;
}

function clients(o) {
  const r = resolve();
  const url = `http://${r.host}:${r.port}/mcp`;
  const stdio = [path.join(r.source, "server.mjs")];
  const uninstall = o.flags.has("--uninstall");
  const onlyArg = o.rest.find((x) => x.startsWith("--client="));
  const only = onlyArg ? onlyArg.split("=")[1].split(",") : null;
  if (o.flags.has("--dry-run")) {
    console.log(JSON.stringify({ url, stdio, only, uninstall, probe: probeClients() }, null, 2));
    return;
  }
  const results = registerAll({ url, stdioArgs: stdio, uninstall, only });
  for (const row of results) console.log((row.ok ? "✓" : "✗") + "  " + row.client.padEnd(14) + " " + (row.file || row.reason));
}

async function update() {
  const r = resolve();
  const gitDir = fs.existsSync(path.join(r.source, ".git")) ? r.source : (fs.existsSync(path.join(ROOT, ".git")) ? ROOT : null);
  if (!gitDir) console.log("no git checkout; skip pull");
  else {
    const pull = spawnSync("git", ["-C", gitDir, "pull", "--ff-only"], { encoding: "utf8" });
    process.stdout.write(pull.stdout || "");
    if (pull.status) process.stderr.write(pull.stderr || "");
  }
  const loc = readLoc() || {};
  loc.version = pkgVersion();
  loc.home = r.home; loc.source = r.source; loc.port = r.port; loc.host = r.host;
  writeLoc(loc);
  await stop();
  await start();
  console.log("updated", pkgVersion());
}

function desktop() {
  const r = resolve();
  const url = `http://${r.host}:${r.port}/ui`;
  const script = path.join(r.source, "desktop", "open.sh");
  if (fs.existsSync(script)) {
    const x = spawn("bash", [script, url], { detached: true, stdio: "ignore" });
    x.unref();
  } else {
    const opener = process.platform === "darwin" ? "open" : "xdg-open";
    spawn(opener, [url], { detached: true, stdio: "ignore" }).unref();
  }
  console.log("desktop", url);
}

function version() {
  const r = resolve();
  console.log(JSON.stringify({ version: pkgVersion(), home: r.home, source: r.source, port: r.port, host: r.host, locator: readLoc() }, null, 2));
}

function configCmd(o) {
  const r = resolve();
  const loc = readLoc() || { home: r.home, source: r.source, port: r.port, host: r.host };
  if (o.kv.set) {
    const [k, ...rest] = o.kv.set.split("=");
    const v = rest.join("=");
    if (k === "home" || k === "source") {
      console.error("home/source are read-only after install; reinstall with --dir");
      process.exitCode = 1; return;
    }
    if (k === "port") loc.port = Number(v);
    else if (k === "host") loc.host = v;
    else { console.error("unknown key"); process.exitCode = 1; return; }
    writeLoc(loc);
  }
  console.log(JSON.stringify({ ...loc, note: "changing home requires reinstall" }, null, 2));
}

function uninstall(o) {
  const x = spawnSync("bash", [path.join(ROOT, "uninstall.sh"), ...o.rest], { stdio: "inherit" });
  process.exit(x.status ?? 1);
}

async function packsCmd(o) {
  const r = resolve();
  const add = o.rest.find((x) => x.startsWith("--add="));
  const remove = o.rest.find((x) => x.startsWith("--remove="));
  const list = o.rest.find((x) => x === "--list" || x === "list");
  if (add) {
    const spec = add.split("=")[1];
    const [kind, ...restParts] = spec.split(":");
    const name = restParts.join(":");
    if (!kind || !name) { console.error("usage: agent-stack packs --add=kind:name (kind: agent|skill|command|workflow|rule|guardrail|script)"); process.exitCode = 1; return; }
    const desc = o.rest.find((x) => x.startsWith("--desc="));
    const body = o.rest.find((x) => x.startsWith("--body="));
    if (!body) { console.error("usage: agent-stack packs --add=kind:name --body=<pack content> [--desc=desc]"); process.exitCode = 1; return; }
    const b = body.split("=")[1];
    const d = desc ? desc.split("=")[1] : "";
    const m = await mcpCall(r, "pack_add", { kind, name, description: d, body: b });
    console.log(JSON.stringify(m, null, 2));
    return;
  }
  if (remove) {
    const spec = remove.split("=")[1];
    const [kind, ...restParts] = spec.split(":");
    const name = restParts.join(":");
    if (!kind || !name) { console.error("usage: agent-stack packs --remove=kind:name"); process.exitCode = 1; return; }
    const m = await mcpCall(r, "pack_remove", { kind, name });
    console.log(JSON.stringify(m, null, 2));
    return;
  }
  // default: list packs via http if running
  const health = await getHttp("/health", r);
  if (!health.ok) { console.log("server not running; start with: agent-stack start"); return; }
  const packs = await getHttp("/packs", r);
  if (!packs.ok) { console.log("could not list packs"); return; }
  const d = packs.body;
  console.log("total packs: " + d.total + " (overlay: " + d.overlay + ")");
  for (const p of d.packs) {
    console.log((p.source === "overlay" ? "  [overlay] " : "  [core    ] ") + p.kind.padEnd(10) + p.name + " — " + (p.description || ""));
  }
}

function mcpRequest(r, obj) {
  return new Promise((resolve) => {
    const req = http.request({ host: r.host, port: r.port, path: "/mcp", method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" } }, (res) => {
      const c = []; res.on("data", (x) => c.push(x)); res.on("end", () => {
        try { resolve({ ok: true, body: JSON.parse(Buffer.concat(c).toString()) }); }
        catch { resolve({ ok: false, body: Buffer.concat(c).toString() }); }
      });
    });
    req.on("error", () => resolve({ ok: false, body: null }));
    req.on("timeout", () => { req.destroy(); resolve({ ok: false, body: null }); });
    req.write(JSON.stringify(obj));
    req.end();
  });
}

async function mcpCall(r, toolName, args) {
  await mcpRequest(r, { jsonrpc: "2.0", id: 0, method: "initialize", params: {} });
  const res = await mcpRequest(r, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: toolName, arguments: args } });
  return res;
}

async function getHttp(pathName, r, timeout = 1500) {
  return new Promise((resolve) => {
    const req = http.get({ host: r.host, port: r.port, path: pathName, timeout }, (res) => {
      const c = []; res.on("data", (x) => c.push(x)); res.on("end", () => {
        try { resolve({ ok: res.statusCode === 200, body: JSON.parse(Buffer.concat(c).toString()) }); }
        catch { resolve({ ok: false, body: null }); }
      });
    });
    req.on("error", () => resolve({ ok: false, body: null }));
    req.on("timeout", () => { req.destroy(); resolve({ ok: false, body: null }); });
  });
}

function usage() {
  return `agent-stack (tiny)

  start       Spawn detached Node; refuse if pid alive
  stop        SIGTERM, wait, SIGKILL; remove pid
  restart     stop + start
  status      pid + GET /health
  logs        tail $HOME/logs/server.log
  doctor      node, home, catalog, pid, health, port, locator, logs, clients
  update      git pull if checkout; rewrite locator; restart (no npm)
  version     package.json + locator
  clients     print MCP snippets; --client=X | --dry-run | --uninstall
  config      show; --set port=N | host=127.0.0.1 (home is read-only)
  packs       list all packs (core + overlay) via /packs endpoint
  packs --add=kind:name --body=<content> [--desc=d]   add a user pack to overlay via MCP
  packs --remove=kind:name                              remove a pack from overlay via MCP
  uninstall   uninstall.sh [--dir PATH] [--yes] [--keep-overlay]
  ui|desktop  open control UI (browser; optional chromium app mode)

  --port N    override for this process
`;
}

import { registerAll, probeClients } from "./lib/clients.mjs";

const o = parse(process.argv);
try {
  switch (o.cmd) {
    case "start": await start(); break;
    case "stop": await stop(); break;
    case "restart": await stop(); await start(); break;
    case "status": await status(); break;
    case "logs": logs(); break;
    case "doctor": await doctor(); break;
    case "update": await update(); break;
    case "version": version(); break;
    case "clients": clients(o); break;
    case "config": configCmd(o); break;
    case "packs": await packsCmd(o); break;
    case "uninstall": uninstall(o); break;
    case "ui":
    case "desktop": desktop(); break;
    default: console.log(usage());
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
