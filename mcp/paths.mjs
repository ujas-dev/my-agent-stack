import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const SCHEMA_VERSION = 1;
export const DEFAULT_PORT = 666;
export const DEFAULT_TRANSPORT = "http";
export const DEFAULT_HOST = "127.0.0.1";

export function defaultHome(userHome = os.homedir()) {
  return path.join(userHome, ".agent-stack");
}

export function locatorPath(userHome = os.homedir()) {
  return path.join(userHome, ".config", "agent-stack", "install.json");
}

export function wrapperPath(userHome = os.homedir()) {
  return path.join(userHome, ".local", "bin", "agent-stack");
}

export function runtimeDirs(home) {
  return {
    logs: path.join(home, "logs"),
    supervisor: path.join(home, "supervisor"),
    pidFile: path.join(home, "supervisor", "server.pid"),
    envFile: path.join(home, ".env"),
    serverLog: path.join(home, "logs", "server.log"),
    queryLog: path.join(home, "logs", "queries.jsonl"),
  };
}

export function forbiddenHomes(userHome = os.homedir()) {
  const extra = [];
  if (process.platform === "linux") extra.push("/mnt/d", "/mnt/c");
  return ["/", "/root", "/home", userHome, ...extra];
}

function realOrAbs(p) {
  try { return fs.realpathSync(p); } catch { return path.resolve(p); }
}

export function assertSafeHome(home, userHome = os.homedir()) {
  const resolved = path.resolve(home);
  const blocked = forbiddenHomes(userHome).map((p) => path.resolve(p));
  if (blocked.some((b) => resolved === b)) {
    throw new Error(`refusing install/uninstall home that is too broad: ${resolved}`);
  }
  return resolved;
}

export function classifySource(dir) {
  const server = path.join(dir, "mcp", "mcp-server.js");
  return fs.existsSync(server) ? "in-place" : "managed";
}

export function layoutForDir(dir) {
  const resolved = path.resolve(dir);
  if (classifySource(resolved) === "in-place") {
    return { mode: "in-place", home: path.join(resolved, ".runtime"), source: resolved };
  }
  return { mode: "managed", home: resolved, source: path.join(resolved, "source") };
}

export function readLocator(userHome = os.homedir()) {
  const file = locatorPath(userHome);
  try {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!data || typeof data !== "object" || !data.home) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeLocator(userHome, fields) {
  const file = locatorPath(userHome);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const record = {
    schemaVersion: SCHEMA_VERSION,
    home: fields.home,
    source: fields.source,
    wrapper: fields.wrapper || wrapperPath(userHome),
    version: fields.version || "0.0.0",
    channel: fields.channel || "stable",
    installed_at: fields.installed_at || new Date().toISOString(),
    port: Number(fields.port) || DEFAULT_PORT,
    transport: fields.transport || DEFAULT_TRANSPORT,
    host: fields.host || DEFAULT_HOST,
    mode: fields.mode || classifySource(fields.source || "") || "managed",
  };
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(record, null, 2) + "\n");
  fs.renameSync(tmp, file);
  return record;
}

export function removeLocator(userHome = os.homedir()) {
  const file = locatorPath(userHome);
  const dir = path.dirname(file);
  try { fs.unlinkSync(file); } catch { /* already gone */ }
  try {
    if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir);
  } catch { /* leave non-empty config dir */ }
}

/**
 * Resolve where this install lives.
 * Priority: requestedDir → AGENT_STACK_HOME → locator → default ~/.agent-stack
 */
export function resolveInstall({ userHome = os.homedir(), env = process.env, requestedDir = null } = {}) {
  if (requestedDir) {
    const layout = layoutForDir(requestedDir);
    assertSafeHome(layout.home, userHome);
    return { ...layout, from: "requestedDir", userHome };
  }
  const envHome = env.AGENT_STACK_HOME;
  const loc = readLocator(userHome);
  if (envHome && String(envHome).trim()) {
    const home = path.resolve(envHome);
    assertSafeHome(home, userHome);
    if (loc?.home && path.resolve(loc.home) === home) {
      return {
        mode: loc.mode || classifySource(loc.source || loc.home),
        home: loc.home,
        source: loc.source || path.join(loc.home, "source"),
        locator: loc,
        from: "locator",
        userHome,
      };
    }
    const sourceEnv = env.AGENT_STACK_SOURCE;
    if (sourceEnv && String(sourceEnv).trim()) {
      return { mode: loc?.mode || "managed", home, source: path.resolve(sourceEnv), from: "env", userHome };
    }
    return { mode: "managed", home, source: path.join(home, "source"), from: "env", userHome };
  }
  if (loc?.home) {
    assertSafeHome(loc.home, userHome);
    return {
      mode: loc.mode || classifySource(loc.source || loc.home),
      home: loc.home,
      source: loc.source || path.join(loc.home, "source"),
      locator: loc,
      from: "locator",
      userHome,
    };
  }
  const home = defaultHome(userHome);
  return { mode: "managed", home, source: path.join(home, "source"), from: "default", userHome };
}

export function serverEntry(source) {
  return path.join(source, "mcp", "mcp-server.js");
}

export function cliEntry(source) {
  return path.join(source, "mcp", "cli.mjs");
}

export { realOrAbs };
