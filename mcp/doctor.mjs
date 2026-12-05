import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { resolveInstall, runtimeDirs, serverEntry, locatorPath, wrapperPath, DEFAULT_PORT, DEFAULT_HOST } from "./paths.mjs";
import { statusServer, probeHealth } from "./supervisor.mjs";

function nodeMajor(bin = process.execPath) {
  try {
    const out = execFileSync(bin, ["-p", "process.versions.node"], { encoding: "utf8" }).trim();
    const major = Number.parseInt(out.split(".")[0], 10);
    return { version: out, major, ok: major >= 18 };
  } catch (e) {
    return { version: null, major: 0, ok: false, error: e.message };
  }
}

function check(name, ok, detail, hint = null) {
  return { name, ok: !!ok, status: ok ? "pass" : "fail", detail, hint };
}

function warn(name, ok, detail, hint = null) {
  return { name, ok: true, status: ok ? "pass" : "warn", detail, hint };
}

export async function runDoctor({ userHome = os.homedir(), env = process.env, requestedDir = null } = {}) {
  const checks = [];
  const node = nodeMajor();
  checks.push(check("node", node.ok, node.ok ? `Node.js ${node.version}` : `Node.js ${node.version || "missing"} (need >= 18)`, "Install Node.js 18+ and re-run."));

  let install;
  try {
    install = resolveInstall({ userHome, env, requestedDir });
  } catch (e) {
    checks.push(check("install-home", false, e.message, "Re-run install.sh with a safe --dir."));
    return { ok: false, checks, install: null };
  }

  const locatorFile = locatorPath(userHome);
  const hasLocator = fs.existsSync(locatorFile);
  checks.push(warn("locator", hasLocator, hasLocator ? locatorFile : "no locator at " + locatorFile, "Run install.sh to write ~/.config/agent-stack/install.json"));

  const homeExists = fs.existsSync(install.home);
  checks.push(check("install-home", homeExists, install.home + " (" + install.mode + ")", "Run bash install.sh"));

  const entry = serverEntry(install.source);
  checks.push(check("source", fs.existsSync(entry), entry, "Clone is incomplete; re-run install.sh"));

  const sdk = path.join(install.source, "node_modules", "@modelcontextprotocol", "sdk");
  checks.push(check("dependencies", fs.existsSync(sdk), sdk, "cd source && npm ci --omit=dev"));

  const wrapper = wrapperPath(userHome);
  checks.push(warn("command", fs.existsSync(wrapper), wrapper, "install.sh command stage writes ~/.local/bin/agent-stack"));

  const dirs = runtimeDirs(install.home);
  let logsOk = false;
  try {
    fs.mkdirSync(dirs.logs, { recursive: true });
    fs.accessSync(dirs.logs, fs.constants.W_OK);
    logsOk = true;
  } catch { logsOk = false; }
  checks.push(check("logs", logsOk, dirs.logs, "Fix permissions on the logs directory"));

  const meta = hasLocator ? JSON.parse(fs.readFileSync(locatorFile, "utf8")) : {};
  const port = Number(env.PORT) || Number(meta.port) || DEFAULT_PORT;
  const host = env.HOST || meta.host || DEFAULT_HOST;
  const st = statusServer({ home: install.home, port, host });
  checks.push(st.stale
    ? check("process", false, "stale pid file " + st.pidFile, "agent-stack stop")
    : check("process", st.running, st.running ? "pid " + st.pid : "not running", "agent-stack start"));

  const health = await probeHealth(host, port);
  checks.push(check("health", health.ok, health.ok ? JSON.stringify(health.body) : host + ":" + port + " not responding", "agent-stack start"));

  try {
    const df = execFileSync("df", ["-Pk", install.home], { encoding: "utf8" }).trim().split("\n").pop();
    const availKb = Number(df.trim().split(/\s+/)[3]);
    const ok = Number.isFinite(availKb) && availKb > 500 * 1024;
    checks.push(warn("disk", ok, Math.round(availKb / 1024) + " MiB free", "Free at least 500 MiB"));
  } catch {
    checks.push(warn("disk", true, "skipped", null));
  }

  const catalogScript = path.join(install.source, "scripts", "validate-catalog.mjs");
  if (fs.existsSync(catalogScript)) {
    try {
      execFileSync(process.execPath, [catalogScript], { cwd: install.source, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      checks.push(check("catalog", true, "validate-catalog.mjs passed"));
    } catch (e) {
      checks.push(check("catalog", false, (e.stderr || e.message || "").toString().slice(0, 400), "Fix catalog findings then re-run"));
    }
  } else {
    checks.push(warn("catalog", false, "scripts/validate-catalog.mjs missing"));
  }

  const ok = checks.every((c) => c.status !== "fail");
  return { ok, checks, install, node };
}

export function formatDoctor(result) {
  const mark = { pass: "✓", warn: "⚠", fail: "✗" };
  const lines = ["agent-stack doctor"];
  for (const c of result.checks) {
    lines.push(`  ${mark[c.status] || "?"}  ${c.name.padEnd(14)} ${c.detail}` + (c.status !== "pass" && c.hint ? `  → ${c.hint}` : ""));
  }
  lines.push(result.ok ? "\nAll required checks passed." : "\nOne or more required checks failed.");
  return lines.join("\n");
}
