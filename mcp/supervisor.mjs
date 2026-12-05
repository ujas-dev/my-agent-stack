import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { runtimeDirs, serverEntry } from "./paths.mjs";

const STOP_WAIT_MS = 5000;
const HEALTH_WAIT_MS = 15000;

export function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function readPid(pidFile) {
  try {
    const n = Number.parseInt(fs.readFileSync(pidFile, "utf8").trim(), 10);
    return Number.isInteger(n) ? n : null;
  } catch {
    return null;
  }
}

export function writePid(pidFile, pid) {
  fs.mkdirSync(path.dirname(pidFile), { recursive: true });
  fs.writeFileSync(pidFile, String(pid) + "\n");
}

export function removePid(pidFile) {
  try { fs.unlinkSync(pidFile); } catch { /* gone */ }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function probeHealth(host, port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const req = http.get({ host, port, path: "/health", timeout: timeoutMs }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        try {
          resolve({ ok: res.statusCode === 200, body: JSON.parse(Buffer.concat(chunks).toString()) });
        } catch {
          resolve({ ok: false, body: null });
        }
      });
    });
    req.on("error", () => resolve({ ok: false, body: null }));
    req.on("timeout", () => { req.destroy(); resolve({ ok: false, body: null }); });
  });
}

export async function findFreePort(host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, host, () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on("error", reject);
  });
}

export function statusServer({ home, port = 666, host = "127.0.0.1" }) {
  const { pidFile } = runtimeDirs(home);
  const pid = readPid(pidFile);
  const alive = pid ? isPidAlive(pid) : false;
  return { running: alive, pid: alive ? pid : null, pidFile, stale: Boolean(pid && !alive), host, port };
}

export async function startServer({
  home,
  source,
  port = 666,
  host = "127.0.0.1",
  nodeBin = process.execPath,
  env = {},
  waitForHealth = true,
} = {}) {
  const dirs = runtimeDirs(home);
  fs.mkdirSync(dirs.supervisor, { recursive: true });
  fs.mkdirSync(dirs.logs, { recursive: true });

  const current = statusServer({ home, port, host });
  if (current.running) {
    return { already: true, pid: current.pid, port, host };
  }
  if (current.stale) removePid(dirs.pidFile);

  const entry = serverEntry(source);
  if (!fs.existsSync(entry)) throw new Error("MCP server not found at " + entry);

  const childEnv = {
    ...process.env,
    TRANSPORT: env.TRANSPORT || "http",
    HOST: host,
    PORT: String(port),
    LOG_DIR: dirs.logs,
    AGENT_STACK_PROTOCOL_DIR: path.join(home, "protocol"),
    ...env,
    PORT: String(port),
    HOST: host,
    LOG_DIR: dirs.logs,
  };

  const out = fs.openSync(dirs.serverLog, "a");
  const child = spawn(nodeBin, [entry], {
    cwd: source,
    env: childEnv,
    detached: true,
    stdio: ["ignore", out, out],
  });
  child.unref();
  fs.closeSync(out);
  writePid(dirs.pidFile, child.pid);

  if (waitForHealth) {
    const deadline = Date.now() + HEALTH_WAIT_MS;
    let last = { ok: false };
    while (Date.now() < deadline) {
      if (!isPidAlive(child.pid)) {
        throw new Error("server process exited during startup; see " + dirs.serverLog);
      }
      last = await probeHealth(host, port);
      if (last.ok) break;
      await sleep(150);
    }
    if (!last.ok) {
      throw new Error("server started (pid " + child.pid + ") but /health did not respond on " + host + ":" + port);
    }
  }

  return { already: false, pid: child.pid, port, host, log: dirs.serverLog };
}

export async function stopServer({ home, timeoutMs = STOP_WAIT_MS } = {}) {
  const dirs = runtimeDirs(home);
  const pid = readPid(dirs.pidFile);
  if (!pid) return { stopped: false, reason: "not-running" };
  if (!isPidAlive(pid)) {
    removePid(dirs.pidFile);
    return { stopped: true, reason: "stale-pid" };
  }
  try { process.kill(pid, "SIGTERM"); } catch { /* already gone */ }
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline && isPidAlive(pid)) await sleep(50);
  if (isPidAlive(pid)) {
    try { process.kill(pid, "SIGKILL"); } catch { /* gone */ }
    await sleep(50);
  }
  removePid(dirs.pidFile);
  return { stopped: true, pid };
}
