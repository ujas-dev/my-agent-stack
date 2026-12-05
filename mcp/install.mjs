#!/usr/bin/env node
// Unified installer for agent-stack MCP.
//
// ONE source of truth: mcp/configs/unified.json. Adding support for a new
// code-agent = add one entry to the "clients" map. Nothing else to change.
//
// Run from the agent-stack root:
//
//   node mcp/install.mjs                    # install for all detected clients
//   node mcp/install.mjs --dry-run          # show what would change, write nothing
//   node mcp/install.mjs --client=kilo,opencode  # target a subset
//   node mcp/install.mjs --uninstall        # remove everywhere
//   node mcp/install.mjs --std              # use stdio transport instead of HTTP
//   AGENT_STACK_MCP_URL=http://host:666/mcp node mcp/install.mjs   # custom URL
//
// The HTTP endpoint and stdio entrypoint both come from unified.json. New
// tools added to the server are visible to all clients on next reconnect.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { resolveInstall, serverEntry } from "./paths.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const UNIFIED_PATH = path.join(ROOT, "mcp", "configs", "unified.json");

if (!fs.existsSync(UNIFIED_PATH)) {
  console.error("[install] FATAL: unified config not found at " + UNIFIED_PATH);
  process.exit(2);
}

const unified = JSON.parse(fs.readFileSync(UNIFIED_PATH, "utf8"));
const SERVER = unified.server;
const CONTAINER = unified.container;
const CLIENTS = unified.clients;

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run") || args.has("-n");
const uninstall = args.has("--uninstall") || args.has("-u");
const useStdio = args.has("--std") || args.has("--stdio") || SERVER.defaultTransport === "stdio";
const clientArg = [...args].find(a => a.startsWith("--client="));
const onlyClients = clientArg ? clientArg.split("=")[1].split(",").map(s => s.trim()) : null;

const SERVER_URL = process.env.AGENT_STACK_MCP_URL || SERVER.http.url;
const SERVER_NAME = SERVER.name;
const INSTALL = resolveInstall({ userHome: os.homedir(), env: process.env });
const SOURCE_ENTRY = serverEntry(INSTALL.source);
if (Array.isArray(SERVER.stdio?.argsNix)) {
  SERVER.stdio.argsNix = SERVER.stdio.argsNix.map((a) => String(a).replace("<source>", INSTALL.source));
}
if (Array.isArray(SERVER.stdio?.argsWin)) {
  const winSource = INSTALL.source.replace(/\//g, "\\");
  SERVER.stdio.argsWin = SERVER.stdio.argsWin.map((a) => String(a).replace("<source>", winSource));
}
if (!SERVER.stdio.argsNix?.length) SERVER.stdio.argsNix = [SOURCE_ENTRY];
if (!SERVER.stdio.argsWin?.length) SERVER.stdio.argsWin = [SOURCE_ENTRY.replace(/\//g, "\\")];

async function liveCatalog() {
  if (useStdio) {
    return { tools: SERVER.alwaysAllow || [], agents: undefined, skills: undefined, commands: undefined, error: null, skipped: true };
  }
  return new Promise((resolve) => {
    const req = http.request(SERVER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json, text/event-stream" },
      timeout: 1500,
    }, (res) => {
      const chunks = [];
      res.on("data", c => chunks.push(c));
      res.on("end", () => {
        try {
          const text = Buffer.concat(chunks).toString();
          const sse = text.split("\n").find(l => l.startsWith("data:"));
          const payload = sse ? sse.slice(5).trim() : text;
          const json = JSON.parse(payload);
          resolve({ tools: json.result?.tools || [], agents: json.result?.agentCount, skills: json.result?.skillCount, commands: json.result?.commandCount });
        } catch (e) { resolve({ tools: [], error: e.message }); }
      });
    });
    req.on("error", (e) => resolve({ tools: [], error: e.message }));
    req.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "server/discover" }));
    req.end();
  });
}

const catalog = await liveCatalog();
if (!catalog.skipped && catalog.tools.length === 0) {
  console.error("[install] WARN: could not reach MCP at " + SERVER_URL + " - " + (catalog.error || "no tools advertised"));
  if (!dryRun) {
    console.error("[install] start it first:  " + CONTAINER.run);
    process.exit(2);
  }
}
if (catalog.skipped) {
  console.log(`[install] stdio transport - using ${(catalog.tools || []).length} tools from unified.json (no live probe)`);
} else {
  console.log(`[install] MCP at ${SERVER_URL} - ${catalog.tools.length} tools, ${catalog.agents} agents, ${catalog.skills} skills, ${catalog.commands} commands`);
}

const HOME = os.homedir();
const WIN = process.platform === "win32";

// Render a per-client entry from a shape template. Substitutes:
//   <url>        SERVER_URL
//   <headers>    SERVER.http.headers  (object)
//   <list>       SERVER.alwaysAllow    (array)
//   <exe>        SERVER.stdio.command
//   <args...>    SERVER.stdio.argsWin / argsNix (each arg as a separate entry)
function fillPlaceholders(node, transport) {
  if (node === null || node === undefined) return node;
  if (typeof node === "string") {
    if (node === "<url>") return SERVER_URL;
    if (node === "<exe>") return SERVER.stdio.command;
    if (node === "<args...>") return "<args...>"; // handled at higher level
    if (node === "<headers>") return SERVER.http.headers;
    if (node === "<list>") return SERVER.alwaysAllow;
    return node;
  }
  if (Array.isArray(node)) {
    // Special case: if the array is ["<exe>", "<args...>"] in a command slot,
    // we flatten it to [command, ...args].
    if (node.length === 2 && node[0] === "<exe>" && node[1] === "<args...>") {
      return [SERVER.stdio.command, ...(WIN ? SERVER.stdio.argsWin : SERVER.stdio.argsNix)];
    }
    return node.map(v => fillPlaceholders(v, transport));
  }
  if (typeof node === "object") {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "<list>") {
        out.alwaysAllow = SERVER.alwaysAllow;
      } else if (k === "args" && Array.isArray(v) && v.length === 1 && v[0] === "<args...>") {
        out.args = WIN ? SERVER.stdio.argsWin : SERVER.stdio.argsNix;
      } else if (k === "command" && v === "<exe>") {
        out.command = SERVER.stdio.command;
      } else if (k === "command" && Array.isArray(v) && v[0] === "<exe>" && v[1] === "<args...>") {
        out.command = [SERVER.stdio.command, ...(WIN ? SERVER.stdio.argsWin : SERVER.stdio.argsNix)];
      } else if (k === "headers" && v === "<headers>") {
        out.headers = SERVER.http.headers;
      } else if (k === "url" && v === "<url>") {
        out.url = SERVER_URL;
      } else if (k === "serverUrl" && v === "<url>") {
        out.serverUrl = SERVER_URL;
      } else if (k === "args" && v === "[\"<args...>\"]") {
        out.args = WIN ? SERVER.stdio.argsWin : SERVER.stdio.argsNix;
      } else {
        out[k] = fillPlaceholders(v, transport);
      }
    }
    return out;
  }
  return node;
}

function buildEntry(client) {
  const transport = useStdio ? "local" : "remote";
  const tmpl = client.shape[transport];
  if (!tmpl) {
    throw new Error("client " + (client.label || "?") + " has no shape for transport " + transport);
  }
  return fillPlaceholders(tmpl, transport);
}

function resolvePath(template) {
  if (!template) return null;
  let p = template;
  p = p.replace(/^~/, HOME);
  p = p.replace(/%APPDATA%/gi, process.env.APPDATA || path.join(HOME, "AppData", "Roaming"));
  p = p.replace(/%USERPROFILE%/gi, process.env.USERPROFILE || HOME);
  p = p.replace(/%LOCALAPPDATA%/gi, process.env.LOCALAPPDATA || path.join(HOME, "AppData", "Local"));
  // <workspace> is left as-is for per-project configs
  return p;
}

function readJSON(p) { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return null; } }
function writeJSON(p, obj) {
  const dir = path.dirname(p);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2) + "\n", "utf8");
}

function upsertTomlSection(text, name, block) {
  // For Codex CLI: each server is its own [mcp_servers.<name>] section.
  const re = new RegExp(`(?:^|\\n)(\\[mcp_servers\\.${name}\\][\\s\\S]*?)(?=\\n\\[|\\n*$|\\Z)`, "m");
  const lines = [`[mcp_servers.${name}]`];
  if (block.url) lines.push(`url = "${block.url}"`);
  if (block.http_headers) {
    lines.push(`http_headers = {`);
    for (const [k, v] of Object.entries(block.http_headers)) lines.push(`  "${k}" = "${v}",`);
    lines.push(`}`);
  }
  if (block.command) {
    if (Array.isArray(block.command)) {
      if (block.command.length === 1) lines.push(`command = "${block.command[0]}"`);
      else { lines.push(`command = [`); block.command.forEach(a => lines.push(`  "${a}",`)); lines.push(`]`); }
    } else lines.push(`command = "${block.command}"`);
  }
  if (block.args) {
    if (block.args.length === 1) lines.push(`args = ["${block.args[0]}"]`);
    else { lines.push(`args = [`); block.args.forEach(a => lines.push(`  "${a}",`)); lines.push(`]`); }
  }
  if (block.env) {
    lines.push(`env = {`);
    for (const [k, v] of Object.entries(block.env)) lines.push(`  "${k}" = "${v}",`);
    lines.push(`}`);
  }
  if (block.alwaysAllow && block.alwaysAllow.length) {
    if (block.alwaysAllow.length === 1) lines.push(`alwaysAllow = ["${block.alwaysAllow[0]}"]`);
    else { lines.push(`alwaysAllow = [`); block.alwaysAllow.forEach(a => lines.push(`  "${a}",`)); lines.push(`]`); }
  }
  const insert = "\n" + lines.join("\n") + "\n";
  return re.test(text) ? text.replace(re, insert) : (text.replace(/\s*$/, "") + insert);
}

function upsertYamlHermes(text, name, block) {
  // For Hermes: mcp_servers:\n  <name>:\n    url: ... (or command/args)
  // Matches cli-config.yaml.example in NousResearch/hermes-agent (no type keys).
  const re = new RegExp(`(?:^|\\n)(mcp_servers:\\s*\\n(?:[ \\t]+[^\\n]*\\n)*?)(?=\\n\\S|$)`, "gm");
  const lines = [`mcp_servers:`, `  ${name}:`];
  if (block.url) lines.push(`    url: ${block.url}`);
  if (block.headers) {
    lines.push(`    headers:`);
    for (const [k, v] of Object.entries(block.headers)) lines.push(`      ${k}: ${v}`);
  }
  if (block.command) {
    if (Array.isArray(block.command)) {
      lines.push(`    command: [${block.command.map(a => `"${a}"`).join(", ")}]`);
    } else {
      lines.push(`    command: ${block.command}`);
      if (block.args) lines.push(`    args:`) + block.args.forEach(a => lines.push(`      - ${a}`));
    }
  }
  if (block.alwaysAllow && block.alwaysAllow.length) {
    if (block.alwaysAllow.length === 1) lines.push(`    alwaysAllow: ["${block.alwaysAllow[0]}"]`);
    else { lines.push(`    alwaysAllow:`); block.alwaysAllow.forEach(a => lines.push(`      - ${a}`)); }
  }
  const insert = "\n" + lines.join("\n") + "\n";
  return re.test(text) ? text.replace(re, "") + insert : (text.replace(/\s*$/, "") + insert);
}

const targetIds = onlyClients ? Object.keys(CLIENTS).filter(k => onlyClients.includes(k)) : Object.keys(CLIENTS);
const results = [];
const writtenFiles = new Set();

for (const id of targetIds) {
  const client = CLIENTS[id];
  if (!client) { results.push({ client: id, file: "(unknown)", action: "SKIP", ok: false, reason: "no such client in unified.json" }); continue; }
  if (client.isPerProject && !client.isRepoLocal) {
    results.push({ client: id, file: client.configPathWin, action: "SKIP", ok: true, reason: "per-project config - edit " + client.configPathWin + " in your repo" });
    continue;
  }
  // isRepoLocal: write the file at process.cwd() (the repo root) regardless of HOME.
  // Used by the Kilo Code AI tool which looks for .kilo/kilo.jsonc in the current workspace.
  let file;
  if (client.isRepoLocal) {
    const relTemplate = WIN ? client.configPathWin : client.configPathNix;
    file = path.resolve(process.cwd(), relTemplate);
  } else {
    const template = WIN ? client.configPathWin : client.configPathNix;
    file = resolvePath(template);
  }
  if (!file) { results.push({ client: id, file: "(unresolved)", action: "SKIP", ok: false, reason: "no path for this platform" }); continue; }
  const dir = path.dirname(file);
  const exists = fs.existsSync(file);
  const format = client.shape?.format || "json";
  let action = "UPDATE";
  try {
    const entry = buildEntry(client);
    if (format === "yaml") {
      const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
      const next = uninstall ? text : upsertYamlHermes(text, SERVER_NAME, entry);
      action = !exists ? "CREATE" : uninstall ? "REMOVE" : "UPDATE";
      if (!dryRun) { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, next, "utf8"); }
    } else if (format === "toml") {
      const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
      const next = uninstall ? text : upsertTomlSection(text, SERVER_NAME, entry);
      action = !exists ? "CREATE" : uninstall ? "REMOVE" : "UPDATE";
      if (!dryRun) { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, next, "utf8"); }
    } else {
      // JSON
      const cfg = exists ? readJSON(file) || {} : {};
      const rootKey = client.shape?.rootKey;
      if (!rootKey) throw new Error("client " + id + " has no shape.rootKey");
      if (client.shape.isArray) {
        // Continue.dev style: array under rootKey
        const arr = (cfg[rootKey] = cfg[rootKey] || []);
        const idx = arr.findIndex(e => e && e.name === SERVER_NAME);
        if (uninstall) {
          if (idx >= 0) arr.splice(idx, 1);
        } else if (idx >= 0) {
          arr[idx] = { ...arr[idx], ...entry };
        } else {
          arr.push({ name: SERVER_NAME, ...entry });
        }
      } else {
        if (!cfg[rootKey]) cfg[rootKey] = {};
        if (uninstall) {
          if (cfg[rootKey][SERVER_NAME]) delete cfg[rootKey][SERVER_NAME];
        } else {
          cfg[rootKey][SERVER_NAME] = entry;
        }
      }
      action = !exists ? "CREATE" : uninstall ? "REMOVE" : "UPDATE";
      if (!dryRun) writeJSON(file, cfg);
    }
    writtenFiles.add(id);
    results.push({ client: id, file, action, ok: true });

    // extraFiles: write plugin / skill / registry files the client needs
    // beyond the main config (e.g. Antigravity-2 plugin path that fixes #71).
    if (client.extraFiles && !uninstall) {
      for (const [efKey, ef] of Object.entries(client.extraFiles)) {
        try {
          if (ef.files) {
            // isRepoLocal: path is relative to process.cwd() (the repo root)
            // instead of HOME. Used for project-level .agents/plugins/ mirrors.
            let efDir;
            if (ef.isRepoLocal) {
              const relTemplate = WIN ? ef.pathWin : ef.pathNix;
              efDir = path.resolve(process.cwd(), relTemplate);
            } else {
              efDir = resolvePath(WIN ? ef.pathWin : ef.pathNix);
            }
            if (efDir) {
              if (!dryRun) fs.mkdirSync(efDir, { recursive: true });
              for (const [fname, repoRel] of Object.entries(ef.files)) {
                const srcPath = path.join(ROOT, repoRel);
                const destPath = path.join(efDir, fname);
                if (!fs.existsSync(srcPath)) {
                  results.push({ client: id + '/' + efKey, file: destPath, action: 'ERROR', ok: false, reason: 'template not found: ' + srcPath });
                  continue;
                }
                const content = fs.readFileSync(srcPath, 'utf8');
                if (!dryRun) fs.writeFileSync(destPath, content, 'utf8');
                results.push({ client: id + '/' + efKey, file: destPath, action: fs.existsSync(destPath) ? 'UPDATE' : 'CREATE', ok: true });
              }
            }
          } else if (ef.merge) {
            const m = ef.merge.match(/^array-path:([^\.\s]+)$/);
            if (!m) throw new Error('unsupported merge directive: ' + ef.merge);
            const arrKey = m[1];
            const regFile = resolvePath(WIN ? ef.pathWin : ef.pathNix);
            if (regFile) {
              const dir = path.dirname(regFile);
              if (!dryRun) fs.mkdirSync(dir, { recursive: true });
              const cfg = fs.existsSync(regFile) ? readJSON(regFile) || {} : {};
              const arr = (cfg[arrKey] = cfg[arrKey] || []);
              const rawPluginPath = resolvePath(WIN ? client.extraFiles.pluginDir.pathWin : client.extraFiles.pluginDir.pathNix);
              if (!rawPluginPath) continue;
              // Antigravity requires an absolute path (not ~ or %USERPROFILE%).
              const absolutePluginPath = WIN ? rawPluginPath.replace(/\//g, '\\\\') : rawPluginPath;
              const idx = arr.findIndex(e => e && e.path === absolutePluginPath);
              const entry = { path: absolutePluginPath, include_only: ['agent-stack'] };
              if (idx >= 0) arr[idx] = entry; else arr.push(entry);
              if (!dryRun) writeJSON(regFile, cfg);
              results.push({ client: id + '/' + efKey, file: regFile, action: fs.existsSync(regFile) ? 'UPDATE' : 'CREATE', ok: true });
            }
          }
        } catch (e) {
          results.push({ client: id + '/' + efKey, file: resolvePath(WIN ? ef.pathWin : ef.pathNix) || '(unresolved)', action: 'ERROR', ok: false, reason: e.message });
        }
      }
    }
  } catch (e) {
    results.push({ client: id, file, action: "ERROR", ok: false, reason: e.message });
  }
}

console.log("\nClient registration results:");
const w = (s, n) => s + " ".repeat(Math.max(0, n - s.length));
for (const r of results) {
  const note = r.ok ? r.file : (r.reason || r.file);
  console.log(`  ${w(r.client, 22)} ${w(r.action, 8)} ${note}`);
}
const touched = results.filter(r => r.action !== "SKIP").length;
console.log(`\n[install] ${dryRun ? "DRY RUN - " : ""}${touched} client file(s) ${uninstall ? "removed from" : (dryRun ? "would touch" : "updated")}.`);
console.log(`[install] Source of truth: mcp/configs/unified.json`);
console.log(`[install] To add a new code agent: add an entry under "clients" in that file. Nothing else to change.`);
console.log(`[install] Restart each client so it re-probes the MCP at ${SERVER_URL}.`);