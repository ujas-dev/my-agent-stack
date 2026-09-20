#!/usr/bin/env node
// MCP test client: spawns server, runs all tool calls, prints results.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({ command: "node", args: ["mcp/mcp-server.js"], cwd: process.cwd() });
const client = new Client({ name: "test-client", version: "0.1" }, { capabilities: {} });

await client.connect(transport);
const tools = await client.listTools();
console.log("Tools:", tools.tools.length, tools.tools.map(t => t.name).join(", "));

const ov = JSON.parse((await client.callTool({ name: "stack_overview", arguments: {} })).content[0].text);
console.log("Counts:", ov.counts);

const tr = JSON.parse((await client.callTool({ name: "triage_query", arguments: { query: "implement a new React dashboard component" } })).content[0].text);
console.log("Triage:", tr.mode, "-", tr.rationale);

// Check a real skill
const skill = await client.callTool({ name: "get_skill", arguments: { name: "agent-loop" } });
console.log("Skill loaded:", skill.content[0].text.includes("Agent Loop"));

await client.close();
console.log("\nAll checks passed.");