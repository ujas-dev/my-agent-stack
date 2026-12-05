#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(root, "mcp", "cli.mjs");

const help = spawnSync(process.execPath, [cli, "help"], { encoding: "utf8" });
assert.equal(help.status, 0, help.stderr);
assert.match(help.stdout, /start\s+Start the HTTP MCP server/);
assert.match(help.stdout, /uninstall/);

const version = spawnSync(process.execPath, [cli, "version"], { encoding: "utf8" });
assert.equal(version.status, 0, version.stderr);
const json = JSON.parse(version.stdout);
assert.ok(json.cli);
assert.ok(json.node);

const unknown = spawnSync(process.execPath, [cli, "not-a-command"], { encoding: "utf8" });
assert.equal(unknown.status, 2);

console.log("cli tests passed");
