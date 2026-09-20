import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
const p = new McpServer({ name: "t", version: "1.0.0" });
p.tool("foo", "test", { a: z.string() }, async () => ({ content: [{ type: "text", text: "ok" }] }));
p.tool("bar", "test 2", {}, async () => ({ content: [{ type: "text", text: "ok" }] }));
const t = p._registeredTools;
console.log("count:", Object.keys(t).length);
console.log("names:", Object.keys(t).join(","));