#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const HOME = os.homedir();
function locPath() { return path.join(HOME, ".config", "agent-stack-tiny", "install.json"); }
function readLoc() { try { return JSON.parse(fs.readFileSync(locPath(), "utf8")); } catch { return null; } }
function defaultHome() { return path.join(HOME, ".agent-stack-tiny"); }

function parse(argv) {
  const a = argv.slice(2);
  const kv = {}; const flags = new Set(); const rest = [];
  let cmd = "help";
  for (let i = 0; i < a.length; i++) {
    if (i === 0 && !a[i].startsWith("-")) { cmd = a[i]; continue; }
    if (a[i] === "--dir" && a[i+1]) { kv.dir = a[++i]; continue; }
    if (a[i] === "--port" && a[i+1]) { kv.port = a[++i]; continue; }
    if (a[i].startsWith("--")) { flags.add(a[i]); rest.push(a[i]); continue; }
    rest.push(a[i]);
  }
  return { cmd, kv, flags, rest };
}

function resolve() {
  const loc = readLoc() || {};
  const home = process.env.AGENT_STACK_TINY_HOME || loc.home || defaultHome();
  const source = process.env.AGENT_STACK_TINY_SOURCE || loc.source || ROOT;
  const port = Number(process.env.PORT) || Number(loc.port) || 666;
  const host = process.env.HOST || loc.host || "127.0.0.1";
  return { home, source, port, host, loc };
}

function pidFile(home) { return path.join(home, "supervisor", "server.pid"); }
function alive(pid) { try { process.kill(pid, 0); return true; } catch { return false; } }

function start() {
  const r = resolve();
  fs.mkdirSync(path.join(r.home, "supervisor"), { recursive: true });
  fs.mkdirSync(path.join(r.home, "logs"), { recursive: true });
  const pf = pidFile(r.home);
  const old = Number(fs.existsSync(pf) ? fs.readFileSync(pf, "utf8") : 0);
  if (old && alive(old)) { console.log("already running pid", old); return; }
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
  fs.writeFileSync(pf, String(child.pid));
  console.log("started", child.pid, `http://${r.host}:${r.port}/mcp`);
}

function stop() {
  const r = resolve();
  const pf = pidFile(r.home);
  const pid = Number(fs.existsSync(pf) ? fs.readFileSync(pf, "utf8") : 0);
  if (pid && alive(pid)) { process.kill(pid, "SIGTERM"); }
  try { fs.unlinkSync(pf); } catch { /* */ }
  console.log(pid ? "stopped " + pid : "not running");
}

function usage() {
  return `agent-stack-tiny <start|stop|restart|status|doctor|ui|uninstall|help> [--port N] [--dir PATH]`;
}

const o = parse(process.argv);
try {
  if (o.cmd === "start") start();
  else if (o.cmd === "stop") stop();
  else if (o.cmd === "restart") { stop(); start(); }
  else if (o.cmd === "status") {
    const r = resolve();
    const pf = pidFile(r.home);
    const pid = Number(fs.existsSync(pf) ? fs.readFileSync(pf, "utf8") : 0);
    http.get({ host: r.host, port: r.port, path: "/metrics", timeout: 1500 }, (res) => {
      const c = []; res.on("data", (x) => c.push(x)); res.on("end", () => {
        console.log(Buffer.concat(c).toString());
      });
    }).on("error", () => console.log(JSON.stringify({ running: !!(pid && alive(pid)), pid, port: r.port, home: r.home }, null, 2)));
  } else if (o.cmd === "doctor") {
    const r = resolve();
    console.log(JSON.stringify({ node: process.version, source: r.source, home: r.home, port: r.port, server: fs.existsSync(path.join(r.source, "server.mjs")), catalog: fs.existsSync(path.join(r.source, "catalog", "guardrails.md")) }, null, 2));
  } else if (o.cmd === "ui") {
    const r = resolve();
    console.log(`http://${r.host}:${r.port}/ui`);
  } else if (o.cmd === "uninstall") {
    const sh = path.join(ROOT, "uninstall.sh");
    const x = spawnSync("bash", [sh, ...o.rest], { stdio: "inherit" });
    process.exit(x.status ?? 1);
  } else console.log(usage());
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
