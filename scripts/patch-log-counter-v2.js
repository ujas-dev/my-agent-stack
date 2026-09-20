const fs = require("node:fs");
const f = process.argv[2];
let c = fs.readFileSync(f, "utf8");

// Add a log counter at the top of the file. Insert before the first function
// definition (or after the path constants). Find the AGENTS_DIR constant.
const marker = "const AGENTS_DIR = path.join(ROOT,";
if (!c.includes(marker)) { console.error("marker not found"); process.exit(1); }
if (c.includes("const LOG_COUNTERS = {")) {
  console.log("log counter already present");
} else {
  const idx = c.indexOf(marker);
  const eol = c.indexOf("\n", idx);
  const insertAt = eol + 1;
  const counter = `
// LOG_COUNTERS: per-category counters so malformed traffic doesn't pollute
// the log. We log the first 3 of each category at full detail, then summarize
// the rest every 50 events.
const LOG_COUNTERS = {
  parseErrors: { count: 0, sample: [] },
  transportErrors: { count: 0, sample: [] }
};
function logCounted(category, msg, detail) {
  const c = LOG_COUNTERS[category];
  c.count++;
  if (c.sample.length < 3) {
    c.sample.push(detail);
    console.error("[agent-stack-mcp] " + msg + " (count=" + c.count + "): " + detail);
    return;
  }
  if (c.count % 50 === 0) {
    console.error("[agent-stack-mcp] " + msg + " (suppressed; total=" + c.count + " since startup, last samples: " + JSON.stringify(c.sample) + ")");
  }
}

`;
  c = c.substring(0, insertAt) + counter + c.substring(insertAt);
  console.log("inserted log counter");
}

// Replace the JSON parse error log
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
"        logCounted(\"transportErrors\", \"request handler error\", err.message);";
// The above doesn't match because the new patch isn't in the file yet
const oldCatchLogActual = "      } catch (err) {\n" +
"        console.error(\"[agent-stack-mcp] request error:\", err.message);";
if (c.includes(oldCatchLogActual)) {
  c = c.replace(oldCatchLogActual, "      } catch (err) {\n" + "        logCounted(\"transportErrors\", \"request handler error\", err.message);");
  console.log("patched main catch log");
} else {
  console.log("(main catch already patched or not found)");
}

fs.writeFileSync(f, c, "utf8");
console.log("done. new size: " + c.length);