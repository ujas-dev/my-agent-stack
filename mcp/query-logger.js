/**
 * query-logger.js — Structured query/routing/decision logger for agent-stack MCP.
 *
 * - Logs to /var/log/agent-stack/queries.jsonl (JSONL format, one event per line)
 * - Falls back to /tmp/.agent/queries.jsonl if /var/log is read-only
 * - Also mirrors every line to stdout so `docker logs` shows it
 * - Auto-purges files older than 7 days at startup and every 6 hours
 * - Safe to call from any tool handler
 *
 * Event schema:
 *   { ts, level, event, tool, query, mode, agents, skills, workflow, duration_ms, error, ... }
 */

import fs from "node:fs";
import path from "node:path";

const PRIMARY_LOG_DIR = "/var/log/agent-stack";
const FALLBACK_LOG_DIR = "/tmp/.agent/logs";
const LOG_FILE = "queries.jsonl";
const RETENTION_DAYS = 7;
const PURGE_INTERVAL_MS = 6 * 60 * 60 * 1000; // every 6 hours

let activeLogDir = null;
let activeLogPath = null;

function pickLogDir() {
  try {
    fs.mkdirSync(PRIMARY_LOG_DIR, { recursive: true });
    // Test write
    const testFile = path.join(PRIMARY_LOG_DIR, ".write-test");
    fs.writeFileSync(testFile, "ok");
    fs.unlinkSync(testFile);
    return PRIMARY_LOG_DIR;
  } catch {
    try {
      fs.mkdirSync(FALLBACK_LOG_DIR, { recursive: true });
      return FALLBACK_LOG_DIR;
    } catch {
      return null;
    }
  }
}

function ensureLog() {
  if (activeLogPath) return activeLogPath;
  activeLogDir = pickLogDir();
  if (!activeLogDir) return null;
  activeLogPath = path.join(activeLogDir, LOG_FILE);
  return activeLogPath;
}

function purgeOldLogs() {
  const dir = activeLogDir || pickLogDir();
  if (!dir) return 0;
  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let purged = 0;
  try {
    const files = fs.readdirSync(dir);
    for (const f of files) {
      const fp = path.join(dir, f);
      try {
        const stat = fs.statSync(fp);
        if (stat.isFile() && stat.mtimeMs < cutoff) {
          fs.unlinkSync(fp);
          purged++;
        }
      } catch { /* skip */ }
    }
  } catch { /* skip */ }
  if (purged > 0) {
    process.stdout.write(`[query-logger] purged ${purged} log file(s) older than ${RETENTION_DAYS} days\n`);
  }
  return purged;
}

function ts() { return new Date().toISOString(); }

function emit(level, event, fields = {}) {
  const record = { ts: ts(), level, event, ...fields };
  const line = JSON.stringify(record);
  // Mirror to docker logs (stdout)
  process.stdout.write(line + "\n");
  // Persist to file
  const fp = ensureLog();
  if (fp) {
    try { fs.appendFileSync(fp, line + "\n"); } catch { /* swallow */ }
  }
  return record;
}

// Public API
export const logger = {
  init() {
    const fp = ensureLog();
    if (fp) {
      emit("info", "logger.init", { log_dir: activeLogDir, log_file: fp, retention_days: RETENTION_DAYS });
    }
    purgeOldLogs();
    // Schedule periodic purge
    setInterval(purgeOldLogs, PURGE_INTERVAL_MS).unref();
    return fp;
  },
  query(tool, query, extra = {}) {
    return emit("info", "query.received", {
      tool,
      query_preview: typeof query === "string" ? query.slice(0, 200) : null,
      query_length: typeof query === "string" ? query.length : 0,
      ...extra,
    });
  },
  routing(tool, mode, workflow, agents, skills, extra = {}) {
    return emit("info", "routing.decision", {
      tool,
      mode,
      workflow,
      agent_count: Array.isArray(agents) ? agents.length : 0,
      agents: Array.isArray(agents) ? agents.slice(0, 10) : [],
      skill_count: Array.isArray(skills) ? skills.length : 0,
      skills: Array.isArray(skills) ? skills.slice(0, 15) : [],
      ...extra,
    });
  },
  toolCall(tool, args, extra = {}) {
    return emit("info", "tool.call", {
      tool,
      args_preview: args ? JSON.stringify(args).slice(0, 300) : null,
      ...extra,
    });
  },
  response(tool, durationMs, extra = {}) {
    return emit("info", "tool.response", {
      tool,
      duration_ms: durationMs,
      ...extra,
    });
  },
  error(tool, err, extra = {}) {
    return emit("error", "tool.error", {
      tool,
      error: err && err.message ? err.message : String(err),
      ...extra,
    });
  },
  logDir() { return activeLogDir; },
  logFile() { return activeLogPath; },
  purgeOldLogs,
};
