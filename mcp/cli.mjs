#!/usr/bin/env node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  resolveInstall, readLocator, writeLocator, runtimeDirs, wrapperPath,
  DEFAULT_PORT, DEFAULT_HOST, DEFAULT_TRANSPORT,
} from "./paths.mjs";
import { startServer, stopServer, statusServer, probeHealth } from "./supervisor.mjs";
import { runDoctor, formatDoctor } from "./doctor.mjs";
import { runUpdate } from "./update.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function pkgVersion() {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version; }
  catch { return "0.0.0"; }
}

function usage() {
  return `agent-stack — native MCP server CLI

Usage:
  agent-stack <command> [options]

Commands:
  start                 Start the HTTP MCP server
  stop                  Stop the server
  restart               Stop then start
  status                Process + /health
  doctor                Diagnostics
  update [--dry-run]    git pull + npm ci + restart
  version               Print versions and install paths
  config                Show install config
  logs [--lines N]      Tail server.log
  clients [args...]     Register MCP into coding clients (mcp/install.mjs)
  install [args...]     Re-run install.sh
  uninstall [args...]   Full removal via uninstall.sh
  help                  This text

Options (most commands):
  --dir PATH            Override install location for this invocation
`;
}

function parseArgs(argv) {
  const args = argv.slice(2);
  const flags = new Set();
  const kv = {};
  const rest = [];
  let command = "help";
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (i === 0 && !a.startsWith("-")) { command = a; continue; }
    if (a === "--dir" && args[i + 1]) { kv.dir = args[++i]; continue; }
    if (a.startsWith("--dir=")) { kv.dir = a.slice(6); continue; }
    if (a === "--lines" && args[i + 1]) { kv.lines = args[++i]; continue; }
    if (a.startsWith("--")) { flags.add(a); rest.push(a); continue; }
    rest.push(a);
  }
  return { command, flags, kv, rest };
}

function loadInstall(opts) {
  return resolveInstall({
    userHome: os.homedir(),
    env: process.env,
    requestedDir: opts.kv.dir || null,
  });
}

function portHost(install) {
  const loc = readLocator(os.homedir()) || {};
  return {
    port: Number(process.env.PORT) || Number(loc.port) || DEFAULT_PORT,
    host: process.env.HOST || loc.host || DEFAULT_HOST,
    transport: process.env.TRANSPORT || loc.transport || DEFAULT_TRANSPORT,
  };
}

async function cmdStart(opts) {
  const install = loadInstall(opts);
  const { port, host } = portHost(install);
  const result = await startServer({ home: install.home, source: install.source, port, host });
  console.log(result.already
    ? `already running (pid ${result.pid}) on http://${host}:${port}/mcp`
    : `started pid ${result.pid} on http://${host}:${port}/mcp`);
}

async function cmdStop(opts) {
  const install = loadInstall(opts);
  const result = await stopServer({ home: install.home });
  console.log(result.stopped ? `stopped${result.pid ? " pid " + result.pid : ""}` : (result.reason || "not running"));
}

async function cmdStatus(opts) {
  const install = loadInstall(opts);
  const { port, host } = portHost(install);
  const st = statusServer({ home: install.home, port, host });
  const health = await probeHealth(host, port);
  console.log(JSON.stringify({
    running: st.running,
    pid: st.pid,
    stale: st.stale,
    home: install.home,
    source: install.source,
    mode: install.mode,
    url: `http://${host}:${port}/mcp`,
    health: health.ok ? health.body : null,
  }, null, 2));
}

async function cmdDoctor(opts) {
  const result = await runDoctor({ requestedDir: opts.kv.dir || null });
  console.log(formatDoctor(result));
  process.exitCode = result.ok ? 0 : 1;
}

async function cmdUpdate(opts) {
  const result = await runUpdate({
    requestedDir: opts.kv.dir || null,
    dryRun: opts.flags.has("--dry-run"),
  });
  console.log(JSON.stringify({
    behind: result.behind,
    local: result.local,
    remote: result.remote,
    steps: result.steps,
    version: result.version,
    dryRun: result.dryRun,
  }, null, 2));
}

function cmdVersion(opts) {
  let install = null;
  try { install = loadInstall(opts); } catch { /* not installed */ }
  const loc = readLocator(os.homedir());
  console.log(JSON.stringify({
    cli: pkgVersion(),
    locator: loc,
    home: install?.home || null,
    source: install?.source || null,
    mode: install?.mode || null,
    node: process.version,
  }, null, 2));
}

function cmdConfig(opts) {
  const install = loadInstall(opts);
  const loc = readLocator(os.homedir());
  const dirs = runtimeDirs(install.home);
  console.log(JSON.stringify({ install, locator: loc, runtime: dirs, wrapper: wrapperPath() }, null, 2));
}

function cmdLogs(opts) {
  const install = loadInstall(opts);
  const log = runtimeDirs(install.home).serverLog;
  if (!fs.existsSync(log)) { console.error("no log at " + log); process.exitCode = 1; return; }
  const n = Number(opts.kv.lines) || 80;
  const text = fs.readFileSync(log, "utf8");
  const lines = text.split("\n");
  console.log(lines.slice(Math.max(0, lines.length - n)).join("\n"));
}

function runScript(script, extraArgs, cwd) {
  const file = path.join(ROOT, script);
  if (!fs.existsSync(file)) {
    console.error("missing " + file);
    process.exit(2);
  }
  const r = spawnSync("bash", [file, ...extraArgs], { stdio: "inherit", cwd: cwd || ROOT });
  process.exit(r.status ?? 1);
}

function runClients(opts) {
  const file = path.join(ROOT, "mcp", "install.mjs");
  const r = spawnSync(process.execPath, [file, ...opts.rest], { stdio: "inherit", cwd: ROOT });
  process.exit(r.status ?? 1);
}

const opts = parseArgs(process.argv);
try {
  switch (opts.command) {
    case "start": await cmdStart(opts); break;
    case "stop": await cmdStop(opts); break;
    case "restart": await cmdStop(opts); await cmdStart(opts); break;
    case "status": await cmdStatus(opts); break;
    case "doctor": await cmdDoctor(opts); break;
    case "update": await cmdUpdate(opts); break;
    case "version": cmdVersion(opts); break;
    case "config": cmdConfig(opts); break;
    case "logs": cmdLogs(opts); break;
    case "clients": runClients(opts); break;
    case "install": runScript("install.sh", opts.rest); break;
    case "uninstall": runScript("uninstall.sh", opts.rest); break;
    case "help":
    case "-h":
    case "--help":
      console.log(usage());
      break;
    default:
      console.error("unknown command: " + opts.command + "\n");
      console.log(usage());
      process.exitCode = 2;
  }
} catch (e) {
  console.error("[agent-stack] " + (e.message || e));
  process.exit(1);
}
