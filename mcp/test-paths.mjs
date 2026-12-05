#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-stack-paths-"));
const userHome = path.join(dir, "home");
fs.mkdirSync(userHome, { recursive: true });

const { resolveInstall, writeLocator, readLocator, classifySource, defaultHome, locatorPath, forbiddenHomes } = await import(new URL("./paths.mjs", import.meta.url));

assert.equal(defaultHome(userHome), path.join(userHome, ".agent-stack"));
assert.equal(locatorPath(userHome), path.join(userHome, ".config", "agent-stack", "install.json"));

const locFile = locatorPath(userHome);
assert.equal(readLocator(userHome), null);

const written = writeLocator(userHome, {
  home: path.join(userHome, ".agent-stack"),
  source: path.join(userHome, ".agent-stack", "source"),
  wrapper: path.join(userHome, ".local", "bin", "agent-stack"),
  version: "1.3.0",
  channel: "stable",
  port: 666,
  transport: "http",
});
assert.equal(written.schemaVersion, 1);
assert.ok(fs.existsSync(locFile));
assert.equal(readLocator(userHome).home, path.join(userHome, ".agent-stack"));

const fromEnv = resolveInstall({
  userHome,
  env: { AGENT_STACK_HOME: path.join(dir, "custom") },
});
assert.equal(fromEnv.home, path.join(dir, "custom"));
assert.equal(fromEnv.source, path.join(dir, "custom", "source"));
assert.equal(fromEnv.mode, "managed");

const fromLocator = resolveInstall({ userHome, env: {} });
assert.equal(fromLocator.home, path.join(userHome, ".agent-stack"));
assert.equal(fromLocator.source, path.join(userHome, ".agent-stack", "source"));

const fromEnvMatchingLocator = resolveInstall({
  userHome,
  env: { AGENT_STACK_HOME: path.join(userHome, ".agent-stack") },
});
assert.equal(fromEnvMatchingLocator.source, path.join(userHome, ".agent-stack", "source"));
assert.equal(fromEnvMatchingLocator.from, "locator");

const customDir = path.join(dir, "opt-as");
const fromDir = resolveInstall({ userHome, env: {}, requestedDir: customDir });
assert.equal(fromDir.home, customDir);
assert.equal(fromDir.source, path.join(customDir, "source"));
assert.equal(fromDir.mode, "managed");

const clone = path.join(dir, "clone");
fs.mkdirSync(path.join(clone, "mcp"), { recursive: true });
fs.writeFileSync(path.join(clone, "mcp", "mcp-server.js"), "export {};\n");
assert.equal(classifySource(clone), "in-place");
assert.equal(classifySource(path.join(dir, "empty-place")), "managed");

const inPlace = resolveInstall({ userHome, env: {}, requestedDir: clone });
assert.equal(inPlace.mode, "in-place");
assert.equal(inPlace.source, clone);
assert.equal(inPlace.home, path.join(clone, ".runtime"));

const forbidden = forbiddenHomes(userHome);
assert.ok(forbidden.includes("/"));
assert.ok(forbidden.includes(userHome));

let threw = false;
try {
  resolveInstall({ userHome, env: {}, requestedDir: "/" });
} catch {
  threw = true;
}
assert.equal(threw, true);

console.log("paths tests passed");
