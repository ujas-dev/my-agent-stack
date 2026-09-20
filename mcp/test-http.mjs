#!/usr/bin/env node
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { spawn } from "node:child_process";
import http from "node:http";

const PORT = 3006;
const server = spawn("node", ["mcp/mcp-server.js"], {
  env: { ...process.env, TRANSPORT: "http", PORT: String(PORT) },
});
server.stderr.on("data", d => process.stderr.write("[server] " + d));

function ping() {
  return new Promise(resolve => {
    const req = http.get(`http://localhost:${PORT}/health`, res => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(500, () => { req.destroy(); resolve(false); });
  });
}
async function waitForServer(maxMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    if (await ping()) return true;
    await new Promise(r => setTimeout(r, 300));
  }
  throw new Error("Server did not start within " + maxMs + "ms");
}

try {
  await waitForServer();
  console.log("Server ready on port", PORT);

  const transport = new StreamableHTTPClientTransport(new URL(`http://localhost:${PORT}/mcp`));
  const client = new Client({ name: "http-test", version: "0.1" }, { capabilities: {} });
  await client.connect(transport);
  console.log("HTTP client connected.");

  const tools = await client.listTools();
  console.log("Tools:", tools.tools.length, "-", tools.tools.map(t => t.name).join(", "));

  const ov = JSON.parse((await client.callTool({ name: "stack_overview", arguments: {} })).content[0].text);
  console.log("Counts:", ov.counts, "| transport:", ov.transport, "port:", ov.port);

  const hc = JSON.parse((await client.callTool({ name: "health_check", arguments: {} })).content[0].text);
  console.log("Health: status=" + hc.status, "uptime=" + hc.uptime_seconds + "s", "mem_rss=" + hc.memory_mb.rss + "MB");

  await client.close();
  server.kill();
  process.exit(0);
} catch (e) {
  console.error("Test failed:", e.message);
  server.kill();
  process.exit(1);
}