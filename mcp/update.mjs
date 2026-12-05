import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { resolveInstall, writeLocator, readLocator, wrapperPath } from "./paths.mjs";
import { startServer, stopServer, statusServer } from "./supervisor.mjs";

function git(source, args) {
  return execFileSync("git", ["-C", source, ...args], { encoding: "utf8" }).trim();
}

export function updatePlan({ userHome = os.homedir(), env = process.env, requestedDir = null, channel = null } = {}) {
  const install = resolveInstall({ userHome, env, requestedDir });
  if (!fs.existsSync(path.join(install.source, ".git"))) {
    throw new Error("source is not a git checkout: " + install.source);
  }
  const branch = git(install.source, ["rev-parse", "--abbrev-ref", "HEAD"]);
  const local = git(install.source, ["rev-parse", "HEAD"]);
  execFileSync("git", ["-C", install.source, "fetch", "origin"], { encoding: "utf8" });
  let remoteRef = "origin/" + (branch === "HEAD" ? "main" : branch);
  try { git(install.source, ["rev-parse", remoteRef]); }
  catch { remoteRef = "origin/main"; }
  const remote = git(install.source, ["rev-parse", remoteRef]);
  return {
    install,
    branch,
    local,
    remote,
    remoteRef,
    behind: local !== remote,
    channel: channel || readLocator(userHome)?.channel || "stable",
  };
}

export async function runUpdate({
  userHome = os.homedir(),
  env = process.env,
  requestedDir = null,
  dryRun = false,
  restart = true,
} = {}) {
  const plan = updatePlan({ userHome, env, requestedDir });
  const steps = [];
  if (dryRun) return { ...plan, dryRun: true, steps: plan.behind ? ["git pull", "npm ci", restart ? "restart" : null].filter(Boolean) : ["already up to date"] };

  if (plan.behind) {
    git(plan.install.source, ["merge", "--ff-only", plan.remoteRef]);
    steps.push("git-pull");
  } else {
    steps.push("already-current");
  }

  execFileSync("npm", ["ci", "--omit=dev", "--no-audit", "--no-fund"], {
    cwd: plan.install.source,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  steps.push("npm-ci");

  const loc = readLocator(userHome) || {};
  let version = loc.version;
  try {
    version = JSON.parse(fs.readFileSync(path.join(plan.install.source, "package.json"), "utf8")).version;
  } catch { /* keep */ }
  writeLocator(userHome, {
    ...loc,
    home: plan.install.home,
    source: plan.install.source,
    wrapper: loc.wrapper || wrapperPath(userHome),
    version,
    channel: plan.channel,
    mode: plan.install.mode,
  });
  steps.push("locator");

  if (restart) {
    const st = statusServer({ home: plan.install.home });
    if (st.running || st.stale) await stopServer({ home: plan.install.home });
    const port = Number(loc.port) || 666;
    const host = loc.host || "127.0.0.1";
    await startServer({ home: plan.install.home, source: plan.install.source, port, host });
    steps.push("restart");
  }

  return { ...plan, dryRun: false, steps, version };
}
