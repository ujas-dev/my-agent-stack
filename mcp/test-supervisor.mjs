#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const {
  startServer, stopServer, statusServer, isPidAlive, readPid, writePid, findFreePort, probeHealth,
} = await import(new URL("./supervisor.mjs", import.meta.url));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-stack-sup-"));
const home = path.join(dir, "runtime");
const source = path.join(dir, "source");
fs.mkdirSync(path.join(home, "supervisor"), { recursive: true });
fs.mkdirSync(path.join(home, "logs"), { recursive: true });
fs.mkdirSync(path.join(source, "mcp"), { recursive: true });

fs.writeFileSync(path.join(source, "mcp", "mcp-server.js"), `
import http from "node:http";
const port = Number(process.env.PORT);
const host = process.env.HOST || "127.0.0.1";
const server = http.createServer((req, res) => {
  if ((req.url || "").split("?")[0] === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok", version: "test" }));
    return;
  }
  res.writeHead(404); res.end();
});
server.listen(port, host);
`);

const pidFile = path.join(home, "supervisor", "server.pid");
assert.equal(isPidAlive(process.pid), true);
assert.equal(isPidAlive(99999999), false);
writePid(pidFile, process.pid);
assert.equal(readPid(pidFile), process.pid);
fs.unlinkSync(pidFile);

assert.equal(statusServer({ home, port: 1 }).running, false);

const port = await findFreePort("127.0.0.1");
const started = await startServer({
  home, source, port, host: "127.0.0.1", nodeBin: process.execPath,
});
assert.ok(started.pid > 0);
assert.equal(isPidAlive(started.pid), true);
const health = await probeHealth("127.0.0.1", port);
assert.equal(health.ok, true);
assert.equal(health.body.status, "ok");
assert.equal(statusServer({ home, port }).running, true);

const again = await startServer({ home, source, port, host: "127.0.0.1" });
assert.equal(again.already, true);

const stoppedOk = await stopServer({ home });
assert.equal(stoppedOk.stopped, true);
assert.equal(isPidAlive(started.pid), false);
assert.equal(fs.existsSync(pidFile), false);
assert.equal(statusServer({ home, port }).running, false);

console.log("supervisor tests passed");
