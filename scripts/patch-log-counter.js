const fs = require("node:fs");
const f = process.argv[2];
let c = fs.readFileSync(f, "utf8");

// Add a log counter near the top of the file. Insert after the AGENTS_DIR
// declarations. We need to add the counter object right before the
// handleHttpRequest function (or any global scope).
const marker = "const GUARDRAILS_FILE = path.join(ROOT,";
if (!c.includes(marker)) { console.error("marker not found"); process.exit(1); }
if (c.includes("// LOG_COUNTER_MARKER")) {
  console.log("log counter already present");
} else {
  // Find the AGENTS_DIR line and insert the counter after the last const
  // before the first function definition.
  const idx = c.indexOf(marker);
  // Find the next blank line + function definition
  const eol = c.indexOf("\n", idx);
  const insertAt = eol + 1;
  const counter = `
// LOG_COUNTER_MARKER
// Lightweight log counters so the log file doesn't fill up with noise from
// malformed traffic. We log the first 5 of each category at full detail,
// then summarize the rest every 100 events.
const LOG_COUNTERS = {
  parseErrors: { count: 0, lastLoggedAt: 0, sample: [] },
  transportErrors: { count: 0, lastLoggedAt: 0, sample: [] },
  requests: { count: 0, lastLoggedAt: 0 }
};
function logCounted(category, msg, detail) {
  const c = LOG_COUNTERS[category];
  c.count++;
  const now = Date.now();
  // Log the first 5 immediately
  if (c.sample.length < 5) {
    c.sample.push(detail);
    console.error("[agent-stack-mcp] " + msg + " (count=" + c.count + "): " + detail);
    c.lastLoggedAt = now;
    return;
  }
  // Then summarize every 100 events
  if (c.count - c.lastLoggedAt >= 100) {
    console.error("[agent-stack-mcp] " + msg + " (suppressed; total=" + c.count + " since startup, last 5 samples: " + JSON.stringify(c.sample) + ")");
    c.lastLoggedAt = c.count;
  }
}

`;
  c = c.substring(0, insertAt) + counter + c.substring(insertAt);
  console.log("inserted log counter");
}

// Replace the JSON parse error log to use the counter
const oldParseLog = "        try { body = JSON.parse(Buffer.concat(chunks).toString()); }\n" +
"          catch (parseErr) {\n" +
"            console.error(\"[agent-stack-mcp] JSON parse error:\", parseErr.message);";
const newParseLog = "        try { body = JSON.parse(Buffer.concat(chunks).toString()); }\n" +
"          catch (parseErr) {\n" +
"            logCounted(\"parseErrors\", \"JSON parse error\", parseErr.message + \" | body prefix: \" + Buffer.concat(chunks).toString().slice(0, 80));";
if (!c.includes(oldParseLog)) { console.error("OLD parse log not found"); process.exit(1); }
c = c.replace(oldParseLog, newParseLog);
console.log("patched parse error log");

// Replace the transport error log
const oldTransportLog = "        try {\n" +
"          await transport.handleRequest(req, res, body);\n" +
"        } catch (transportErr) {\n" +
"          console.error(\"[agent-stack-mcp] transport error:\", transportErr.message);";
const newTransportLog = "        try {\n" +
"          await transport.handleRequest(req, res, body);\n" +
"        } catch (transportErr) {\n" +
"          logCounted(\"transportErrors\", \"transport error\", transportErr.message);";
if (!c.includes(oldTransportLog)) { console.error("OLD transport log not found"); process.exit(1); }
c = c.replace(oldTransportLog, newTransportLog);
console.log("patched transport error log");

// Replace the main catch log
const oldCatchLog = "      } catch (err) {\n" +
"        console.error(\"[agent-stack-mcp] request error:\", err.message);";
const newCatchLog = "      } catch (err) {\n" +
"        logCounted(\"transportErrors\", \"request handler error\", err.message);";
if (!c.includes(oldCatchLog)) { console.error("OLD catch log not found"); process.exit(1); }
c = c.replace(oldCatchLog, newCatchLog);
console.log("patched catch log");

fs.writeFileSync(f, c, "utf8");
console.log("done. new size: " + c.length);