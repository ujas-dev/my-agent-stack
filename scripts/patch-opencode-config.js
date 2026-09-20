const fs = require("node:fs");
const f = process.argv[2];
let c = fs.readFileSync(f, "utf8");

// Idempotent: if already has alwaysAllow, skip
if (c.includes('"alwaysAllow": [') && c.includes('"agent-stack"')) {
  console.log("already has alwaysAllow - skipping");
  process.exit(0);
}

// Find the agent-stack mcp block and add alwaysAllow
// Pattern: "agent-stack": { ... "enabled": true } -> add alwaysAllow
const old = '"agent-stack": {\n      "type": "remote",\n      "url": "http://localhost:666/mcp",\n      "headers": {\n        "Accept": "application/json, text/event-stream"\n      },\n      "enabled": true\n    }';
const rep = '"agent-stack": {\n      "type": "remote",\n      "url": "http://localhost:666/mcp",\n      "headers": {\n        "Accept": "application/json, text/event-stream"\n      },\n      "enabled": true,\n      "alwaysAllow": [\n        "route_user_query",\n        "list_agents", "get_agent",\n        "list_skills", "get_skill",\n        "list_commands", "get_command",\n        "list_rules", "get_rule",\n        "get_guardrails",\n        "list_workflows", "get_workflow",\n        "triage_query",\n        "auto_orchestrate",\n        "auto_orchestrate_loop",\n        "auto_orchestrate_execute",\n        "loop_capture", "loop_execute", "loop_status",\n        "stack_overview",\n        "health_check"\n      ]\n    }';
if (!c.includes(old)) { console.error("agent-stack block not found"); process.exit(1); }
c = c.replace(old, rep);
fs.writeFileSync(f, c, "utf8");
console.log("added alwaysAllow to opencode mcp block");