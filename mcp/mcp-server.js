#!/usr/bin/env node
/**
 * agent-stack MCP Server - stdio + HTTP + HTTPS transports
 *
 * Run modes:
 *   node mcp/mcp-server.js                              (stdio - direct tool integration)
 *   TRANSPORT=http  PORT=666 node mcp/mcp-server.js    (HTTP)
 *   TRANSPORT=https PORT=3443 node mcp/mcp-server.js    (HTTPS - self-signed)
 *   HTTPS_KEY=/path/to/key HTTPS_CERT=/path/to/cert     (custom certs)
 *
 * Every tool reads live from the root folders; zero body copies.
 */

import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import fs from "node:fs";
import https from "node:https";
import http from "node:http";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { logger as ql } from "./query-logger.js";
import { GroundingStore } from "./protocol/grounding-store.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const AGENTS_DIR = path.join(ROOT, "agents");
const SKILLS_DIR = path.join(ROOT, "skills");
const COMMANDS_DIR = path.join(ROOT, "commands");
const RULES_DIR = path.join(ROOT, "rules");
const GUARDRAILS_FILE = path.join(ROOT, "guardrails", "GUARDRAILS.md");
const WORKFLOWS_DIR = path.join(ROOT, "workflows");
async function catalogRevision() { return (await catalog()).revision; }
const groundingStore = new GroundingStore();

// Init structured query logger
ql.init();

// Map of keyword -> skills + agents to include in the plan.
const STACK_MAP = {
  python: { skills: ["python-patterns", "python-testing"], agents: ["python-reviewer"] },
  fastapi: { skills: ["fastapi-patterns"], agents: [] },
  django: { skills: ["python-patterns"], agents: ["python-reviewer"] },
  flask: { skills: ["python-patterns"], agents: ["python-reviewer"] },
  node: { skills: ["nodejs-keccak256"], agents: ["typescript-reviewer"] },
  typescript: { skills: [], agents: ["typescript-reviewer"] },
  javascript: { skills: [], agents: ["typescript-reviewer"] },
  react: { skills: ["react-patterns", "react-performance", "react-testing"], agents: ["react-reviewer"] },
  vue: { skills: ["vue-patterns"], agents: ["vue-reviewer"] },
  angular: { skills: ["angular-developer"], agents: [] },
  nextjs: { skills: ["nextjs-turbopack", "react-patterns", "react-performance"], agents: ["react-reviewer"] },
  "next.js": { skills: ["nextjs-turbopack", "react-patterns", "react-performance"], agents: ["react-reviewer"] },
  svelte: { skills: [], agents: [] },
  go: { skills: ["golang-patterns", "golang-testing"], agents: ["go-reviewer", "go-build-resolver"] },
  golang: { skills: ["golang-patterns", "golang-testing"], agents: ["go-reviewer", "go-build-resolver"] },
  rust: { skills: ["rust-patterns", "rust-testing"], agents: ["rust-reviewer", "rust-build-resolver"] },
  java: { skills: ["java-coding-standards", "springboot-patterns"], agents: ["java-reviewer", "java-build-resolver"] },
  kotlin: { skills: ["kotlin-patterns", "kotlin-testing", "kotlin-coroutines-flows"], agents: ["kotlin-reviewer", "kotlin-build-resolver"] },
  swift: { skills: ["swiftui-patterns", "swift-concurrency-6-2"], agents: ["swift-reviewer", "swift-build-resolver"] },
  ios: { skills: ["swiftui-patterns", "swift-concurrency-6-2"], agents: ["swift-reviewer", "swift-build-resolver"] },
  flutter: { skills: ["dart-flutter-patterns", "flutter-dart-code-review"], agents: ["dart-build-resolver"] },
  dart: { skills: ["dart-flutter-patterns"], agents: ["dart-build-resolver"] },
  csharp: { skills: ["csharp-testing", "dotnet-patterns"], agents: ["csharp-reviewer"] },
  dotnet: { skills: ["csharp-testing", "dotnet-patterns"], agents: ["csharp-reviewer"] },
  ".net": { skills: ["csharp-testing", "dotnet-patterns"], agents: ["csharp-reviewer"] },
  cpp: { skills: ["cpp-coding-standards", "cpp-testing"], agents: ["cpp-reviewer", "cpp-build-resolver"] },
  "c++": { skills: ["cpp-coding-standards", "cpp-testing"], agents: ["cpp-reviewer", "cpp-build-resolver"] },
  ruby: { skills: [], agents: [] },
  elixir: { skills: [], agents: [] },
  php: { skills: [], agents: ["php-reviewer"] },
  laravel: { skills: ["laravel-patterns", "laravel-security", "laravel-tdd"], agents: ["php-reviewer"] },
  android: { skills: ["android-clean-architecture", "compose-multiplatform-patterns"], agents: ["kotlin-reviewer"] },
  postgres: { skills: ["postgres-patterns"], agents: ["database-reviewer"] },
  postgresql: { skills: ["postgres-patterns"], agents: ["database-reviewer"] },
  mysql: { skills: ["mysql-patterns"], agents: ["database-reviewer"] },
  sql: { skills: [], agents: ["database-reviewer"] },
  redis: { skills: ["redis-patterns"], agents: [] },
  clickhouse: { skills: ["clickhouse-io"], agents: [] },
  mongo: { skills: [], agents: ["database-reviewer"] },
  mongodb: { skills: [], agents: ["database-reviewer"] },
  auth: { skills: ["security-review", "hipaa-compliance"], agents: ["security-reviewer"] },
  security: { skills: ["security-review", "security-scan"], agents: ["security-reviewer"] },
  docker: { skills: ["docker-patterns", "deployment-patterns"], agents: [] },
  kubernetes: { skills: ["kubernetes-patterns"], agents: [] },
  k8s: { skills: ["kubernetes-patterns"], agents: [] },
  deploy: { skills: ["deployment-patterns", "canary-watch", "production-audit"], agents: [] },
  ci: { skills: ["deployment-patterns", "github-ops"], agents: [] },
  "ci/cd": { skills: ["deployment-patterns", "github-ops"], agents: [] },
  github: { skills: ["github-ops"], agents: [] },
  test: { skills: ["test-driven-development", "tdd-workflow", "verification-before-completion"], agents: ["test-engineer", "qa-tester", "verifier"] },
  e2e: { skills: ["e2e-testing", "browser-qa", "webapp-testing"], agents: ["e2e-runner"] },
  frontend: { skills: ["frontend-patterns", "frontend-a11y", "make-interfaces-feel-better"], agents: ["designer", "a11y-architect"] },
  ui: { skills: ["frontend-patterns", "make-interfaces-feel-better"], agents: ["designer"] },
  ux: { skills: ["make-interfaces-feel-better"], agents: ["designer"] },
  accessibility: { skills: ["accessibility", "frontend-a11y"], agents: ["a11y-architect"] },
  a11y: { skills: ["accessibility", "frontend-a11y"], agents: ["a11y-architect"] },
  design: { skills: ["design-system", "frontend-design-direction", "frontend-design"], agents: ["designer"] },
  ml: { skills: ["mle-workflow", "ml-adoption-playbook"], agents: ["mle-reviewer"] },
  "machine learning": { skills: ["mle-workflow", "ml-adoption-playbook", "pytorch-patterns"], agents: ["mle-reviewer"] },
  pytorch: { skills: ["pytorch-patterns"], agents: [] },
  data: { skills: ["data-scraper-agent", "data-throughput-accelerator"], agents: ["database-reviewer"] },
  performance: { skills: ["react-performance", "latency-critical-systems"], agents: ["performance-optimizer"] },
  perf: { skills: ["react-performance", "latency-critical-systems"], agents: ["performance-optimizer"] },
  api: { skills: ["api-design", "api-connector-builder"], agents: [] },
  rest: { skills: ["api-design"], agents: [] },
  webhook: { skills: ["api-design", "api-connector-builder"], agents: [] },
  crypto: { skills: ["evm-token-decimals", "defi-amm-security"], agents: ["security-reviewer"] },
  evm: { skills: ["evm-token-decimals"], agents: [] },
  trading: { skills: ["llm-trading-agent-security"], agents: ["security-reviewer"] },
  blockchain: { skills: ["defi-amm-security"], agents: [] },
  healthcare: { skills: ["healthcare-emr-patterns", "healthcare-phi-compliance", "hipaa-compliance"], agents: ["healthcare-reviewer"] },
  phi: { skills: ["healthcare-phi-compliance", "hipaa-compliance"], agents: ["healthcare-reviewer"] },
  hipaa: { skills: ["hipaa-compliance"], agents: ["healthcare-reviewer"] },
  agent: { skills: ["agent-architecture-audit", "agentic-engineering", "agentic-os"], agents: ["agent-evaluator"] },
  agents: { skills: ["agent-architecture-audit", "agentic-engineering", "agentic-os"], agents: ["agent-evaluator"] },
  mcp: { skills: ["mcp-server-patterns"], agents: [] },
  refactor: { skills: ["code-humanizer"], agents: ["code-reviewer", "refactor-cleaner"] },
  simplify: { skills: [], agents: ["code-simplifier"] },
  cleanup: { skills: ["code-standardization"], agents: ["code-simplifier"] },
  migrate: { skills: ["database-migrations"], agents: ["code-reviewer"] },
  migration: { skills: ["database-migrations"], agents: ["code-reviewer"] },
  debug: { skills: ["systematic-debugging", "diagnosing-superpowers"], agents: ["debugger", "build-error-resolver"] },
  bug: { skills: ["systematic-debugging", "test-driven-development"], agents: ["debugger"] },
  comment: { skills: [], agents: ["comment-analyzer"] },
  doc: { skills: ["article-writing", "brand-voice"], agents: ["writer", "doc-updater"] },
  docs: { skills: ["article-writing", "brand-voice"], agents: ["writer", "doc-updater"] },
  documentation: { skills: ["article-writing"], agents: ["writer", "doc-updater"] },
  readme: { skills: [], agents: ["doc-updater"] },
  spec: { skills: ["spec-driven-workflow", "intent-driven-development", "writing-plans"], agents: ["planner"] },
  "design doc": { skills: ["spec-driven-workflow", "writing-plans"], agents: ["planner"] },
  plan: { skills: ["writing-plans", "spec-driven-workflow"], agents: ["planner"] },
  review: { skills: ["verification-before-completion"], agents: ["reviewer", "code-reviewer", "code-simplifier"] },
  verify: { skills: ["verification-before-completion", "verification-loop"], agents: ["verifier", "reviewer"] },
  evidence: { skills: ["evidence-first-answering"], agents: ["evidence-auditor"] },
  grounding: { skills: ["evidence-first-answering"], agents: ["evidence-auditor"] },
  hallucination: { skills: ["evidence-first-answering"], agents: ["evidence-auditor"] },
  benchmark: { skills: ["benchmark-harness"], agents: ["benchmark-engineer"] },
  eval: { skills: ["benchmark-harness"], agents: ["benchmark-engineer"] },
  ponytail: { skills: ["minimal-review"], agents: ["code-simplifier"] },
  audit: { skills: ["production-audit", "verification-loop"], agents: ["reviewer"] },
  search: { skills: ["exa-search", "deep-research"], agents: [] },
  research: { skills: ["deep-research", "exa-search", "scientific-thinking-literature-review", "market-research"], agents: ["researcher"] },
  marketing: { skills: ["content-engine", "marketing-campaign", "brand-voice"], agents: ["marketing-agent"] },
  content: { skills: ["content-engine", "article-writing", "brand-voice"], agents: ["writer"] },
  brand: { skills: ["brand-discovery", "brand-voice"], agents: [] },
  seo: { skills: ["seo"], agents: [] },
  investor: { skills: ["investor-materials", "investor-outreach"], agents: [] },
  lead: { skills: ["lead-intelligence"], agents: [] },
  shipping: { skills: ["logistics-exception-management", "returns-reverse-logistics"], agents: [] },
  warehouse: { skills: ["inventory-demand-planning"], agents: [] },
  energy: { skills: ["energy-procurement"], agents: [] },
  freight: { skills: ["carrier-relationship-management"], agents: [] },
  customs: { skills: ["customs-trade-compliance"], agents: [] },
  production: { skills: ["production-scheduling", "quality-nonconformance"], agents: [] },
  quality: { skills: ["quality-nonconformance"], agents: [] },
  billing: { skills: ["finance-billing-ops", "customer-billing-ops"], agents: [] },
  finance: { skills: ["finance-billing-ops"], agents: [] },
  fintech: { skills: ["finance-billing-ops", "llm-trading-agent-security", "defi-amm-security"], agents: [] },
  homelab: { skills: ["homelab-network-setup", "homelab-vlan-segmentation", "homelab-network-readiness"], agents: [] },
  iot: { skills: ["homelab-network-setup", "homelab-vlan-segmentation"], agents: [] },
  vpn: { skills: ["homelab-wireguard-vpn", "homelab-network-readiness"], agents: [] },
  dns: { skills: ["homelab-pihole-dns"], agents: [] },
  firewall: { skills: ["homelab-network-readiness", "homelab-vlan-segmentation"], agents: [] },
  vlan: { skills: ["homelab-vlan-segmentation"], agents: [] },
  voice: { skills: ["fal-ai-media"], agents: [] },
  video: { skills: ["remotion-video-creation", "video-editing", "taste", "tasteforge-video", "manim-video"], agents: [] },
  image: { skills: ["fal-ai-media", "ios-icon-gen", "frontend-slides"], agents: ["designer"] },
  render: { skills: ["remotion-video-creation", "taste", "frontend-slides"], agents: [] },
  presentation: { skills: ["frontend-slides"], agents: [] },
  slides: { skills: ["frontend-slides"], agents: [] },
  recommendation: { skills: ["recsys-pipeline-architect"], agents: [] },
  scraper: { skills: ["data-scraper-agent"], agents: [] },
  scraping: { skills: ["data-scraper-agent"], agents: [] },
  kafka: { skills: [], agents: [] },
  stream: { skills: ["clickhouse-io"], agents: [] },
  queue: { skills: ["django-celery"], agents: [] },
  celery: { skills: ["django-celery"], agents: [] },
  healthcheck: { skills: ["canary-watch"], agents: [] },
  observability: { skills: ["canary-watch", "production-audit"], agents: [] },
  monitoring: { skills: ["canary-watch", "production-audit"], agents: [] },
  devops: { skills: ["deployment-patterns", "docker-patterns", "canary-watch"], agents: [] },
  sre: { skills: ["canary-watch", "production-audit"], agents: [] }
};
function expandStack(q) {
  const skills = new Set();
  const agents = new Set();
  const qLower = (q || "").toLowerCase();
  for (const [kw, map] of Object.entries(STACK_MAP)) {
    if (qLower.includes(kw)) {
      map.skills.forEach(s => skills.add(s));
      map.agents.forEach(a => agents.add(a));
    }
  }
  return { skills: [...skills], agents: [...agents] };
}
function listDirs(p) { try { return fs.readdirSync(p, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort(); } catch { return []; } }
function listFiles(p, ext) { try { return fs.readdirSync(p, { withFileTypes: true }).filter(f => f.isFile() && (!ext || f.name.endsWith(ext))).map(f => f.name).sort(); } catch { return []; } }
function listFilesRecursive(root, ext) {
  const out = [];
  function walk(dir) {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && (!ext || entry.name.endsWith(ext))) out.push(path.relative(root, full).split(path.sep).join("/"));
    }
  }
  walk(root);
  return out.sort();
}
function safeCatalogPath(root, ...parts) {
  const base = path.resolve(root);
  const target = path.resolve(root, ...parts);
  return target === base || target.startsWith(base + path.sep) ? target : null;
}
function safeRead(p) { try { return fs.readFileSync(p, "utf8").replace(/^﻿/, ""); } catch { return null; } }
// Frontmatter and descriptions live in the first few KB. Reading only the head
// keeps catalog construction off a 22MB read (this environment takes ~20s to
// read the whole tree through the Docker layer).
function readHead(p, max = 8192) {
  let fd;
  try {
    fd = fs.openSync(p, "r");
    const buffer = Buffer.alloc(max);
    const read = fs.readSync(fd, buffer, 0, max, 0);
    return buffer.subarray(0, read).toString("utf8").replace(/^﻿/, "");
  } catch {
    return null;
  } finally {
    if (fd !== undefined) { try { fs.closeSync(fd); } catch { /* already closed */ } }
  }
}
function parseFrontmatter(content) {
  const m = content?.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!m) return { data: {}, body: content || "" };
  try { return { data: yaml.load(m[1]) || {}, body: content.slice(m[0].length) }; } catch { return { data: {}, body: content }; }
}
function summary(text, max = 200) { const s = (text || "").replace(/\s+/g, " ").trim(); return s.length <= max ? s : s.slice(0, max - 3) + "..."; }
// ---- Catalog index ------------------------------------------------------
// One pass builds name/description/path metadata for every entity. Every
// list_*/get_* call reads from this index instead of re-reading hundreds of
// SKILL.md files per call (was 0.5-2.8s per call).
//
// Built lazily, from file heads only, and in slices. The catalog is ~22MB and
// this filesystem serves it at ~8ms/file, so a single synchronous pass held the
// event loop for 6s and delayed live `initialize`/`tools/list` responses behind
// it. buildCatalog() yields between slices instead.
let _catalog = null;
let _buildPromise = null;

function yieldToLoop() { return new Promise((resolve) => setImmediate(resolve)); }

// Resolves to the index, building it once. Concurrent callers share one build.
function catalog() {
  if (_catalog) return Promise.resolve(_catalog);
  if (!_buildPromise) {
    _buildPromise = buildCatalog()
      .then((index) => { _catalog = index; _buildPromise = null; return index; })
      .catch((err) => { _buildPromise = null; throw err; });
  }
  return _buildPromise;
}

// The already-built index, or null while it is still building. Read-only
// metadata (stack_overview) uses this so it never waits on the scan.
function catalogIfReady() { return _catalog; }

async function refreshCatalog() { _catalog = null; _buildPromise = null; return catalog(); }

async function buildCatalog() {
  const started = Date.now();
  const SLICE = 32;
  let sinceYield = 0;
  const tick = async () => {
    if (++sinceYield >= SLICE) { sinceYield = 0; await yieldToLoop(); }
  };

  const agentRows = [];
  for (const file of listFiles(AGENTS_DIR, ".md")) {
    const name = file.replace(/\.md$/, "");
    const target = path.join(AGENTS_DIR, file);
    const head = readHead(target) || "";
    const { data } = parseFrontmatter(head);
    agentRows.push({
      name,
      description: typeof data.description === "string" ? data.description : "",
      mode: data.mode || "subagent",
      path: target,
    });
    await tick();
  }

  const skillRows = [];
  const brokenSkills = [];
  for (const name of listDirs(SKILLS_DIR)) {
    const target = path.join(SKILLS_DIR, name, "SKILL.md");
    const head = readHead(target);
    if (head === null) { brokenSkills.push(name); await tick(); continue; }
    const { data } = parseFrontmatter(head);
    skillRows.push({
      name,
      description: typeof data.description === "string" ? data.description : "",
      tags: Array.isArray(data.tags) ? data.tags.filter((t) => typeof t === "string") : [],
      path: target,
    });
    await tick();
  }

  const commandRows = [];
  for (const file of listFiles(COMMANDS_DIR, ".md")) {
    const name = file.replace(/\.md$/, "");
    const target = path.join(COMMANDS_DIR, file);
    const head = readHead(target) || "";
    const { data } = parseFrontmatter(head);
    commandRows.push({
      name,
      description: typeof data.description === "string" ? data.description : summary(head, 120),
      path: target,
    });
    await tick();
  }

  const ruleRows = listFilesRecursive(RULES_DIR, ".md").map((id) => ({
    id,
    name: path.basename(id, ".md"),
    path: path.join(RULES_DIR, id),
  }));

  // Workflows are few and their bodies are needed by the planner, so read them
  // in full.
  const pipelineDir = path.join(WORKFLOWS_DIR, "pipelines");
  const workflowRows = listFiles(pipelineDir, ".yaml")
    .concat(listFiles(pipelineDir, ".yml"))
    .sort()
    .map((file) => {
      const target = path.join(pipelineDir, file);
      const content = safeRead(target) || "";
      const { data } = parseFrontmatter(content);
      return {
        name: file.replace(/\.(yaml|yml)$/, ""),
        file,
        description: typeof data.description === "string" ? data.description : summary(content, 120),
        path: target,
        body: content,
      };
    });

  const index = {
    built_at: new Date().toISOString(),
    agents: agentRows,
    skills: skillRows,
    brokenSkills,
    commands: commandRows,
    rules: ruleRows,
    workflows: workflowRows,
  };
  index.counts = {
    agents: agentRows.length,
    skills: skillRows.length,
    commands: commandRows.length,
    rules: ruleRows.length,
    workflows: workflowRows.length,
  };
  index.byName = {
    agent: new Map(agentRows.map((r) => [r.name, r])),
    skill: new Map(skillRows.map((r) => [r.name, r])),
    command: new Map(commandRows.map((r) => [r.name, r])),
    rule: new Map(),
    workflow: new Map(workflowRows.map((r) => [r.name, r])),
  };
  for (const row of ruleRows) {
    index.byName.rule.set(row.id, row);
    if (!index.byName.rule.has(row.name)) index.byName.rule.set(row.name, row);
  }
  // Revision is derived from the index itself, so it costs no extra I/O and
  // still changes whenever a name, description, tag, or workflow body changes.
  index.revision = `sha256:${crypto.createHash("sha256").update(JSON.stringify({
    agents: agentRows.map((r) => [r.name, r.description, r.mode]),
    skills: skillRows.map((r) => [r.name, r.description, r.tags]),
    commands: commandRows.map((r) => [r.name, r.description]),
    rules: ruleRows.map((r) => r.id),
    workflows: workflowRows.map((r) => [r.file, r.description, r.body.length]),
  })).digest("hex")}`;
  index.build_ms = Date.now() - started;
  return index;
}

function agents() { return catalog().then((i) => i.agents.map((r) => r.name)); }
function skills() { return catalog().then((i) => i.skills.map((r) => r.name)); }
function commands() { return catalog().then((i) => i.commands.map((r) => r.name)); }
function rules() { return catalog().then((i) => i.rules.map((r) => r.id)); }
function workflows() { return catalog().then((i) => i.workflows.map((r) => r.file)); }

// Directory-only counts for the startup banner and stack_overview, so neither
// has to wait for the full index (description + tag parse) to be built.
function fastCounts() {
  return {
    agents: listFiles(AGENTS_DIR, ".md").length,
    skills: listDirs(SKILLS_DIR).length,
    commands: listFiles(COMMANDS_DIR, ".md").length,
    rules: listFilesRecursive(RULES_DIR, ".md").length,
    workflows: listFiles(path.join(WORKFLOWS_DIR, "pipelines"), ".yaml").length
      + listFiles(path.join(WORKFLOWS_DIR, "pipelines"), ".yml").length,
  };
}

// Warm the index once the transport can answer initialize/tools/list, so the
// build's slices overlap idle time instead of the first real request.
function warmCatalog() {
  setTimeout(() => {
    const started = Date.now();
    catalog()
      .then((index) => {
        console.error(`[agent-stack-mcp] catalog ready in ${Date.now() - started}ms (${index.counts.skills} skills, revision ${index.revision.slice(0, 19)})`);
      })
      .catch((err) => { console.error("[agent-stack-mcp] catalog warm failed:", err.message); });
  }, 0).unref?.();
}

let SERVER_VERSION = "1.3.0";
try { SERVER_VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version || SERVER_VERSION; } catch { /* keep default when package.json is unreadable */ }

const SERVER_INSTRUCTIONS = [
  "You are connected to the agent-stack MCP server.",
  "It exposes 94 specialized agents, 463 skills, 145 commands, 5 workflow pipelines, rules, and the GUARDRAILS cybersecurity charter.",
  "MANDATORY ROUTING RULE: For any non-trivial user request, you MUST call route_user_query or auto_orchestrate FIRST with the user raw query as the only argument. Do NOT call list_skills, get_skill, list_agents, get_agent, list_workflows, or any other read tool first - those are for after orchestration decides the plan.",
  "If the user request is a single short question, you may use triage_query instead.",
  "Always load get_guardrails before producing a final answer that touches auth, input, files, network, crypto, or admin surfaces.",
  "For factual or code-changing work, prefer grounding_start -> grounding_register_evidence -> grounding_submit. A PASS receipt validates only submitted structured claims; never present it as proof that arbitrary prose is truthful.",
  "If you do not know which agent or skill to use, call auto_orchestrate with the user query as the single argument. It returns the full plan.",
  "Never invent tool, agent, or skill names. Always call list_skills or list_agents to discover real names before referencing them.",
].join(" ");

function createServer() {
  const s = new McpServer(
    {
      name: "agent-stack",
      version: SERVER_VERSION,
      description: "agent-stack: 94 agents, 463 skills, 145 commands, rules, guardrails, workflows",
    },
    // The SDK reads instructions from ServerOptions, not from serverInfo.
    { instructions: SERVER_INSTRUCTIONS },
  );
  makeToolHandlersFor(s);
  return s;
}
// stdio keeps one long-lived server. HTTP builds one per request below, and
// both paths must carry the same `instructions` - the routing contract is the
// whole point of connecting this server.
const server = createServer();

// ---- Shared planner ------------------------------------------------------
// One implementation for triage, auto_orchestrate, auto_orchestrate_loop, and
// auto_orchestrate_execute. Four copies used to drift (one injected an agent
// name as a skill); this is now the single source of routing truth.
const CORE_SKILLS = [
  "test-driven-development", "verification-before-completion", "verification-loop",
  "intent-driven-development", "minimal-review", "evidence-first-answering",
];
const CODE_KEYWORDS = /\b(code|implement|build|create|refactor|modify|edit|change|fix|update|add|remove|delete|write|generate|restructure|migrate|integrate)\b/;
const PLAN_STOPWORDS = new Set([
  "the", "and", "for", "with", "this", "that", "from", "into", "your", "you",
  "are", "not", "but", "all", "any", "can", "how", "what", "when", "where",
  "which", "use", "using", "make", "code", "app", "application", "please",
]);

function tokenize(text) {
  return [...new Set((text || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2))];
}

function classifyQuery(raw) {
  const q = (raw || "").toLowerCase();
  const matched = [];
  const hit = (words) => { for (const word of words) if (q.includes(word)) matched.push(word); };
  let mode = "SOLO";
  let rationale = "Small question / explanation - handle directly.";
  let workflow = null;
  const req = ["minimal-diff"];
  if (/\b(fix|bug|error|broken|fail|crash|wrong|regression)\b/.test(q)) {
    mode = "FIX"; rationale = "Bug report -> workflows/pipelines/fix-defect.yaml"; workflow = "fix-defect";
    req.push("systematic-debugging", "test-driven-development");
    hit(["fix", "bug", "error", "broken", "fail", "crash", "wrong", "regression"]);
  } else if (/\b(review|verify|check|audit|gate|validate)\b/.test(q)) {
    mode = "VERIFY"; rationale = "Review/verify -> workflows/pipelines/verify-loop.yaml"; workflow = "verify-loop";
    req.push("verification-before-completion", "code-review");
    hit(["review", "verify", "check", "audit", "gate", "validate"]);
  } else if (/\b(benchmark|evaluate|measure)\b/.test(q)) {
    mode = "PIPELINE"; rationale = "Evaluation request -> workflows/pipelines/benchmark-loop.yaml"; workflow = "benchmark-loop";
    req.push("benchmark-harness");
    hit(["benchmark", "evaluate", "measure"]);
  } else if (/\b(build|implement|add|new feature|refactor|create|migrate|integrate)\b/.test(q)) {
    mode = "PIPELINE"; rationale = "Non-trivial build -> workflows/pipelines/spec-to-code.yaml"; workflow = "spec-to-code";
    req.push("spec-driven-workflow", "writing-plans");
    hit(["build", "implement", "add", "new feature", "refactor", "create", "migrate", "integrate"]);
  } else if (q.length > 200) {
    mode = "PIPELINE"; rationale = "Long / multi-step query - run as a pipeline."; workflow = "spec-to-code";
  }
  const confidence = mode === "SOLO"
    ? (q.length > 40 ? 0.4 : 0.6)
    : Math.min(0.95, 0.7 + new Set(matched).size * 0.05);
  return { mode, rationale, workflow, req: [...new Set(req)], matched: [...new Set(matched)], confidence };
}

function rankSkills(index, query, exclude = new Set(), limit = 10) {
  const qTokens = tokenize(query).filter((t) => !PLAN_STOPWORDS.has(t));
  if (!qTokens.length) return [];
  const scored = [];
  for (const skill of index.skills) {
    if (exclude.has(skill.name)) continue;
    const name = skill.name.toLowerCase();
    const desc = skill.description.toLowerCase();
    let score = 0;
    for (const token of qTokens) {
      if (name === token) score += 50;
      else if (name.includes(token)) score += 20;
      if (desc.includes(token)) score += 4;
      for (const tag of skill.tags) if (tag.toLowerCase().includes(token)) score += 8;
    }
    if (score > 0) scored.push({ name: skill.name, score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((row) => row.name);
}

async function buildPlan(query, options = {}) {
  const index = await catalog();
  const classification = classifyQuery(query);
  const mode = options.mode || classification.mode;
  const q = (query || "").toLowerCase();
  const stack = expandStack(query);

  const humanizer = CODE_KEYWORDS.test(q) ? ["code-humanizer"] : [];
  const requestedSkills = [
    ...classification.req,
    "minimal-diff", "code-standardization",
    ...humanizer,
    ...stack.skills,
    ...CORE_SKILLS,
    ...(options.skills || []),
  ];
  const skillIndex = index.byName.skill;
  const unknownSkills = [...new Set(requestedSkills)].filter((s) => !skillIndex.has(s));
  const requiredSkills = [...new Set(requestedSkills)].filter((s) => skillIndex.has(s));

  const baseAgents = [
    "orchestrator", "planner", "implementer", "reviewer", "verifier", "test-engineer",
    "qa-tester", "code-reviewer", "debugger", "build-error-resolver", "e2e-runner",
    "security-reviewer", "performance-optimizer", "doc-updater", "code-simplifier",
    "agent-evaluator", "benchmark-engineer", "evidence-auditor", "loop-operator",
    "skill-forger", "harness-optimizer",
  ];
  const explicitAgents = options.agents || [];
  const candidateAgents = [...new Set([...baseAgents, ...stack.agents, ...explicitAgents])];
  const agentIndex = index.byName.agent;
  const unknownAgents = candidateAgents.filter((a) => !agentIndex.has(a));
  const qWords = tokenize(query);
  const selectedAgents = candidateAgents
    .filter((name) => agentIndex.has(name))
    .filter((name) => {
      if (name === "orchestrator" || explicitAgents.includes(name) || stack.agents.includes(name)) return true;
      const desc = agentIndex.get(name).description.toLowerCase();
      return qWords.some((word) => !PLAN_STOPWORDS.has(word) && desc.includes(word));
    })
    .slice(0, options.agentLimit || 25);

  const requestedWorkflow = options.workflow || classification.workflow;
  const workflowRow = requestedWorkflow
    ? index.byName.workflow.get(requestedWorkflow)
      || index.workflows.find((w) => w.name.includes(requestedWorkflow))
    : null;
  const unknownWorkflow = requestedWorkflow && !workflowRow ? requestedWorkflow : null;

  return {
    mode,
    rationale: classification.rationale,
    workflow: workflowRow ? workflowRow.name : (requestedWorkflow || null),
    workflow_file: workflowRow ? workflowRow.file : null,
    workflow_body: workflowRow ? workflowRow.body : null,
    confidence: classification.confidence,
    matched_keywords: classification.matched,
    agents: selectedAgents,
    required_skills: requiredSkills,
    suggested_skills: rankSkills(index, query, new Set(requiredSkills), options.suggestionLimit || 10),
    rules: options.rules && options.rules.length ? options.rules : index.rules.map((r) => r.id),
    guardrails: safeRead(GUARDRAILS_FILE) ? "GUARDRAILS.md loaded" : "missing",
    unknown_references: [
      ...unknownSkills.map((name) => ({ kind: "skill", name })),
      ...unknownAgents.map((name) => ({ kind: "agent", name })),
      ...(unknownWorkflow ? [{ kind: "workflow", name: unknownWorkflow }] : []),
    ],
  };
}

function renderEnrichedPrompt(plan, query) {
  return `You are operating in ${plan.mode} mode (confidence ${plan.confidence}).\n` +
    (plan.matched_keywords.length ? `Matched signals: ${plan.matched_keywords.join(", ")}.\n` : "") +
    (plan.agents.length ? `Primary agent candidates: ${plan.agents.join(", ")}.\n` : "") +
    `Required skills: ${plan.required_skills.join(", ")}.\n` +
    (plan.suggested_skills.length ? `Suggested skills: ${plan.suggested_skills.join(", ")}.\n` : "") +
    (plan.workflow ? `Workflow: ${plan.workflow}.\n` : "") +
    `Guardrails: ${plan.guardrails === "GUARDRAILS.md loaded" ? "Active - see get_guardrails" : "None"}.\n` +
    `Rules: ${plan.rules.length} rules available via list_rules/get_rule.\n` +
    (plan.unknown_references.length ? `WARNING: unresolved references (do not invent them): ${plan.unknown_references.map((r) => r.kind + ":" + r.name).join(", ")}.\n` : "") +
    `Accuracy contract: use grounding_start, grounding_register_evidence, and grounding_submit before final factual claims.\n` +
    `\nUser query:\n${query}\n` +
    `\nExecute using the selected agents, skills, workflow, rules, and guardrails.`;
}

function makeToolHandlersFor(server) {
  // ---- Resources ----
  server.resource("agent", new ResourceTemplate("agent://{name}", { list: undefined }), async (uri, { name }) => {
    const target = safeCatalogPath(AGENTS_DIR, name + ".md");
    const c = target ? safeRead(target) : null;
    if (!c) throw new Error("Agent not found: " + name);
    return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: c }] };
  });
  server.resource("skill", new ResourceTemplate("skill://{name}", { list: undefined }), async (uri, { name }) => {
    const target = safeCatalogPath(SKILLS_DIR, name, "SKILL.md");
    const c = target ? safeRead(target) : null;
    if (!c) throw new Error("Skill not found: " + name);
    return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: c }] };
  });
  server.resource("command", new ResourceTemplate("command://{name}", { list: undefined }), async (uri, { name }) => {
    const target = safeCatalogPath(COMMANDS_DIR, name + ".md");
    const c = target ? safeRead(target) : null;
    if (!c) throw new Error("Command not found: " + name);
    return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: c }] };
  });
  server.resource("rule", new ResourceTemplate("rule://{name}", { list: undefined }), async (uri, { name }) => {
    const normalized = String(name).replace(/^\/+/, "");
    const candidates = [
      safeCatalogPath(RULES_DIR, normalized + ".md"),
      safeCatalogPath(RULES_DIR, normalized),
      safeCatalogPath(RULES_DIR, "upstream", normalized + ".md"),
    ].filter(Boolean);
    for (const c of candidates) {
      const content = safeRead(c);
      if (content) return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: content }] };
    }
    // Basename fallback so upstream packs are readable without the full path.
    const ruleIndex = (await catalog()).byName.rule;
    const row = ruleIndex.get(normalized) || ruleIndex.get(path.basename(normalized, ".md"));
    const content = row ? safeRead(row.path) : null;
    if (content) return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: content }] };
    throw new Error("Rule not found: " + name);
  });
  server.resource("guardrails", new ResourceTemplate("guardrails://charter", {
    list: async () => ({
      resources: [{
        uri: "guardrails://charter",
        name: "guardrails",
        title: "GUARDRAILS cybersecurity charter",
        description: "Binding security charter: secrets, input handling, destructive actions, dependencies, merge gate, incidents.",
        mimeType: "text/markdown",
      }],
    }),
  }), async (uri) => {
    return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: safeRead(GUARDRAILS_FILE) || "" }] };
  });
  server.resource("workflow", new ResourceTemplate("workflow://{name}", {
    // Workflows are only 5 entries, so listing them is cheap and useful.
    // Agent/skill/command templates stay unlisted on purpose: 700 entries in
    // resources/list would cost more context than the tools that list them.
    list: async () => ({
      resources: (await catalog()).workflows.map((w) => ({
        uri: "workflow://" + w.name,
        name: w.name,
        description: summary(w.description, 120),
        mimeType: "text/yaml",
      })),
    }),
  }), async (uri, { name }) => {
    const dir = path.join(WORKFLOWS_DIR, "pipelines");
    for (const n of [name + ".yaml", name + ".yml", name]) {
      const target = safeCatalogPath(dir, n);
      const c = target ? safeRead(target) : null;
      if (c) return { contents: [{ uri: uri.href, mimeType: "text/yaml", text: c }] };
    }
    throw new Error("Workflow not found: " + name);
  });

  // ---- Tools ----
  server.tool("grounding_start", "Start a server-tracked answer contract. The client must submit claims and scope items before treating an answer as verified.", {
    request: z.string().min(1).max(100000),
    scope: z.object({ deliverables: z.array(z.string()).default([]), required_sections: z.array(z.string()).default([]), forbidden_topics: z.array(z.string()).default([]) }).optional(),
    model: z.string().optional(), provider: z.string().optional(), catalog_revision: z.string().optional(),
  }, async (input) => {
    const session = groundingStore.startSession({ ...input, catalog_revision: input.catalog_revision || await catalogRevision() });
    return { content: [{ type: "text", text: JSON.stringify({ ...session, required_claim_types: ["observed", "inferred", "recommended", "unknown"], release_gate: "grounding_submit", limitations: ["This validates submitted structured claims; it cannot control prose a client refuses to submit."] }, null, 2) }] };
  });
  server.tool("grounding_register_evidence", "Capture immutable evidence for a grounding session. Repository evidence is read and hashed by the server.", {
    session_id: z.string(), kind: z.enum(["repository_file", "repository_range", "tool_result", "command_output", "external_url", "user_provided", "model_assertion"]),
    locator: z.string().min(1).max(2000), excerpt: z.string().max(200000).optional(), content_hash: z.string().optional(), authority: z.string().optional(),
  }, async (input) => {
    try {
      const evidence = groundingStore.registerEvidence(input, [ROOT]);
      return { content: [{ type: "text", text: JSON.stringify(evidence, null, 2) }] };
    } catch (err) { return { content: [{ type: "text", text: err.message }], isError: true }; }
  });
  server.tool("grounding_submit", "Validate a structured answer against its captured evidence and declared scope.", {
    session_id: z.string(), answer: z.string().max(500000),
    claims: z.array(z.object({ claim_id: z.string(), text: z.string(), type: z.enum(["observed", "inferred", "recommended", "unknown"]), evidence_ids: z.array(z.string()).default([]), confidence: z.enum(["high", "medium", "low"]).optional(), inference: z.string().optional(), reason: z.string().optional() })),
    scope_items: z.array(z.string()).default([]), uncertainty: z.array(z.record(z.any())).default([]),
  }, async ({ session_id, ...input }) => {
    try { return { content: [{ type: "text", text: JSON.stringify(groundingStore.submit(session_id, input), null, 2) }] }; }
    catch (err) { return { content: [{ type: "text", text: err.message }], isError: true }; }
  });
  server.tool("grounding_release", "Trusted-client release gate. Returns the answer only when the latest grounding submission has a PASS receipt.", { session_id: z.string() }, async ({ session_id }) => {
    try { return { content: [{ type: "text", text: JSON.stringify(groundingStore.release(session_id), null, 2) }] }; }
    catch (err) { return { content: [{ type: "text", text: err.message }], isError: true }; }
  });
  server.tool("benchmark_register", "Register a reproducible benchmark manifest and baseline/candidate revisions.", {
    name: z.string().min(1), manifest: z.record(z.any()), baseline_revision: z.string().optional(), candidate_revision: z.string().optional(),
  }, async (input) => ({ content: [{ type: "text", text: JSON.stringify(groundingStore.registerBenchmark({ ...input, candidate_revision: input.candidate_revision || await catalogRevision() }), null, 2) }] }));
  server.tool("benchmark_record_case", "Record one benchmark attempt with model/provider/catalog metadata and grader receipts.", {
    benchmark_id: z.string(), case_id: z.string(), attempt: z.number().int().positive(), model: z.string(), provider: z.string(), catalog_revision: z.string(), result: z.enum(["pass", "fail"]),
    prompt_hash: z.string().optional(), latency_ms: z.number().nonnegative().optional(), input_tokens: z.number().nonnegative().optional(), output_tokens: z.number().nonnegative().optional(), cost: z.number().nonnegative().optional(), failure_cluster: z.string().optional(), grader_receipts: z.array(z.string()).optional(),
  }, async ({ benchmark_id, ...input }) => {
    try { return { content: [{ type: "text", text: JSON.stringify(groundingStore.recordBenchmarkCase(benchmark_id, input), null, 2) }] }; }
    catch (err) { return { content: [{ type: "text", text: err.message }], isError: true }; }
  });
  server.tool("benchmark_report", "Compute separate pass@1, pass@k, pass^k, metadata completeness, and promotion status.", { benchmark_id: z.string() }, async ({ benchmark_id }) => {
    try { return { content: [{ type: "text", text: JSON.stringify(groundingStore.reportBenchmark(benchmark_id), null, 2) }] }; }
    catch (err) { return { content: [{ type: "text", text: err.message }], isError: true }; }
  });
  // Front door: the canonical first tool to call for any user query.
  // Cheap, deterministic, easy for the model to pick over 19 alternatives.
  server.tool("route_user_query", "PREFERRED ENTRY POINT. Call this FIRST with the user raw query as the only argument. It returns either a SOLO-mode reply (for greetings) or a directive to call auto_orchestrate. Do NOT call list_skills, get_skill, list_agents, get_agent, or any other read tool first - this tool is the canonical first step.", {
    query: z.string().describe("The user raw query"),
  }, async ({ query }) => {
    const _start = Date.now();
    ql.query("route_user_query", query);
    const q = (query || "").trim();
    if (q.length < 12 && /^(hi|hello|hey|thanks|thank you|ok|yes|no|bye)/i.test(q)) {
      ql.routing("route_user_query", "SOLO", null, [], [], { duration_ms: Date.now() - _start });
      return { content: [{ type: "text", text: JSON.stringify({
        mode: "SOLO",
        rationale: "Greeting or single-word reply - answer directly without orchestration.",
        reply: "Hello! I am agent-stack. Give me a task (e.g. add a dark-mode toggle to the React app and write tests for it) and I will route it through auto_orchestrate.",
        next_action: "answer user directly",
      }, null, 2) }] };
    }
    ql.routing("route_user_query", "PIPELINE", null, [], [], { duration_ms: Date.now() - _start });
    return { content: [{ type: "text", text: JSON.stringify({
      mode: "PIPELINE",
      rationale: "Non-trivial user request detected. Forwarding to auto_orchestrate.",
      next_action: "Call tool: auto_orchestrate",
      next_action_arguments: { query: q },
      plan: [
        "1. Call auto_orchestrate(query=<the user query>) - it returns mode/agents/skills/workflow/guardrails",
        "2. If retry/recovery is needed, call auto_orchestrate_loop instead",
        "3. Execute the returned plan with get_agent / get_skill / get_workflow / get_guardrails",
        "4. Start a grounding session, register evidence, and submit structured claims before a final factual answer",
        "5. Verify with the review + test gates",
      ],
    }, null, 2) }] };
  });
  server.tool("list_agents", "List all available agents with their descriptions.", {}, async () => {
    const rows = (await catalog()).agents.map(({ name, description, mode }) => ({ name, description, mode }));
    return { content: [{ type: "text", text: JSON.stringify({ count: rows.length, agents: rows }, null, 2) }] };
  });
  server.tool("get_agent", "Get the full definition of a single agent.", { name: z.string() }, async ({ name }) => {
    const target = safeCatalogPath(AGENTS_DIR, name + ".md");
    const c = target ? safeRead(target) : null;
    if (!c) return { content: [{ type: "text", text: "Agent not found: " + name }], isError: true };
    return { content: [{ type: "text", text: c }] };
  });
  server.tool("list_skills", "List all available skills with descriptions.", {
    query: z.string().max(500).optional().describe("Optional search query"),
  }, async ({ query }) => {
    let rows = (await catalog()).skills.map(({ name, description }) => ({ name, description }));
    if (query) { const q = query.toLowerCase(); rows = rows.filter(r => r.name.toLowerCase().includes(q) || r.description.toLowerCase().includes(q)); }
    return { content: [{ type: "text", text: JSON.stringify({ count: rows.length, skills: rows }, null, 2) }] };
  });
  server.tool("get_skill", "Get the full body of a skill pack.", { name: z.string() }, async ({ name }) => {
    const target = safeCatalogPath(SKILLS_DIR, name, "SKILL.md");
    const c = target ? safeRead(target) : null;
    if (!c) return { content: [{ type: "text", text: "Skill not found: " + name }], isError: true };
    return { content: [{ type: "text", text: c }] };
  });
  server.tool("list_commands", "List all slash commands.", {}, async () => {
    const rows = (await catalog()).commands.map(({ name, description }) => ({ name, description }));
    return { content: [{ type: "text", text: JSON.stringify({ count: rows.length, commands: rows }, null, 2) }] };
  });
  server.tool("get_command", "Get the full body of a slash command.", { name: z.string() }, async ({ name }) => {
    const target = safeCatalogPath(COMMANDS_DIR, name + ".md");
    const c = target ? safeRead(target) : null;
    if (!c) return { content: [{ type: "text", text: "Command not found: " + name }], isError: true };
    return { content: [{ type: "text", text: c }] };
  });
  server.tool("list_rules", "List all rule files.", {}, async () => {
    const all = (await catalog()).rules;
    const top = all.filter((r) => !r.id.includes("/")).map((r) => r.id);
    const up = all.filter((r) => r.id.startsWith("upstream/")).map((r) => r.id.slice("upstream/".length));
    return { content: [{ type: "text", text: JSON.stringify({ top_level: top, upstream: up, total: top.length + up.length }, null, 2) }] };
  });
  server.tool("get_rule", "Get the body of a rule file. Accepts an id, a relative path, or a unique basename.", { name: z.string().max(300) }, async ({ name }) => {
    const normalized = name.replace(/\\/g, "/").replace(/^\/+/, "");
    const candidates = [
      safeCatalogPath(RULES_DIR, normalized + ".md"),
      safeCatalogPath(RULES_DIR, normalized),
      safeCatalogPath(RULES_DIR, "upstream", normalized + ".md"),
      safeCatalogPath(RULES_DIR, "upstream", normalized),
    ].filter(Boolean);
    for (const candidate of candidates) {
      const content = safeRead(candidate);
      if (content) return { content: [{ type: "text", text: content }] };
    }
    // Fall back to a unique basename/id match so 128 upstream packs are usable
    // without knowing the exact directory layout.
    const wanted = path.basename(normalized).replace(/\.md$/, "");
    const matches = (await catalog()).rules.filter((r) => r.name === wanted || r.id === normalized || r.id === normalized + ".md");
    if (matches.length === 1) {
      const content = safeRead(matches[0].path);
      if (content) return { content: [{ type: "text", text: content }] };
    }
    if (matches.length > 1) {
      return { content: [{ type: "text", text: "Ambiguous rule name: " + name + ". Matches: " + matches.map((r) => r.id).join(", ") }], isError: true };
    }
    return { content: [{ type: "text", text: "Rule not found: " + name }], isError: true };
  });
  server.tool("get_guardrails", "The binding cybersecurity charter.", {}, async () => {
    return { content: [{ type: "text", text: safeRead(GUARDRAILS_FILE) || "GUARDRAILS.md missing" }] };
  });
  server.tool("list_workflows", "List all canonical workflow pipelines.", {}, async () => {
    const rows = (await catalog()).workflows.map(({ name, description }) => ({ name, description }));
    return { content: [{ type: "text", text: JSON.stringify({ count: rows.length, workflows: rows }, null, 2) }] };
  });
  server.tool("get_workflow", "Get the YAML body of a workflow pipeline.", { name: z.string() }, async ({ name }) => {
    const dir = path.join(WORKFLOWS_DIR, "pipelines");
    for (const ext of [".yaml", ".yml", ""]) {
      const target = safeCatalogPath(dir, name + ext);
      const c = target ? safeRead(target) : null;
      if (c) return { content: [{ type: "text", text: c }] };
    }
    return { content: [{ type: "text", text: "Workflow not found: " + name }], isError: true };
  });
  // ---- Catalog search ----------------------------------------------------
  // Ranked search across every entity. list_skills(query) is a blind substring
  // match; this weights exact/name/tag/description hits so 463 skills stay usable.
  async function searchCatalog(query, options = {}) {
    const whole = (query || "").toLowerCase().trim();
    const tokens = tokenize(query).filter((t) => !PLAN_STOPWORDS.has(t));
    const kinds = options.kind ? (Array.isArray(options.kind) ? options.kind : [options.kind]) : null;
    const limit = Math.min(Math.max(options.limit || 15, 1), 100);
    const scoreRow = (name, description, tags) => {
      const n = name.toLowerCase();
      const d = description.toLowerCase();
      let s = 0;
      if (whole) {
        if (n === whole) s += 100;
        else if (n.includes(whole)) s += 30;
        if (d.includes(whole)) s += 10;
      }
      for (const t of tokens) {
        if (n === t) s += 40;
        else if (n.includes(t)) s += 16;
        if (d.includes(t)) s += 5;
        for (const tag of tags) if (tag.toLowerCase().includes(t)) s += 8;
      }
      return s;
    };
    const index = await catalog();
    const rows = [];
    const push = (kind, list) => {
      if (kinds && !kinds.includes(kind)) return;
      for (const row of list) {
        const score = scoreRow(row.name, row.description || "", row.tags || []);
        if (score > 0) rows.push({ kind, name: row.name, score, description: summary(row.description || "", 200) });
      }
    };
    push("skill", index.skills);
    push("agent", index.agents);
    push("command", index.commands);
    push("workflow", index.workflows);
    if (!kinds || kinds.includes("rule")) {
      for (const row of index.rules) {
        const score = scoreRow(row.name, "", []);
        if (score > 0) rows.push({ kind: "rule", name: row.id, score, description: "" });
      }
    }
    return rows.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, limit);
  }

  server.tool("search_catalog", "Ranked search across agents, skills, commands, rules, and workflows. Use this instead of scanning list_* output when you know what capability you need.", {
    query: z.string().min(1).max(500).describe("What you are looking for"),
    kind: z.array(z.enum(["agent", "skill", "command", "rule", "workflow"])).optional().describe("Restrict to these entity kinds"),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum results (default 15)"),
  }, async ({ query, kind, limit }) => {
    const _start = Date.now();
    ql.query("search_catalog", query);
    const results = await searchCatalog(query, { kind, limit });
    return { content: [{ type: "text", text: JSON.stringify({
      query,
      count: results.length,
      results,
      duration_ms: Date.now() - _start,
    }, null, 2) }] };
  });

  // ---- Catalog audit -----------------------------------------------------
  // Runtime version of scripts/validate-catalog.mjs. Catches what a static gate
  // cannot see: a plan that references an agent name as a skill, count drift
  // between the index and stack.json, and skills with no readable SKILL.md.
  server.tool("catalog_audit", "Audit the live catalog: missing descriptions, unreadable skill packs, phantom plan references, and count drift against stack.json. Run after any catalog change.", {}, async () => {
    const checkedAt = new Date().toISOString();
    const index = await catalog();
    const findings = [];
    const add = (severity, code, detail) => findings.push({ severity, code, detail });

    for (const row of index.agents) if (!row.description) add("warn", "agent_missing_description", row.name);
    for (const row of index.skills) if (!row.description) add("warn", "skill_missing_description", row.name);
    for (const row of index.commands) if (!row.description) add("warn", "command_missing_description", row.name);
    for (const name of index.brokenSkills) add("error", "skill_missing_SKILL_md", name);
    if (!safeRead(GUARDRAILS_FILE)) add("error", "guardrails_missing", GUARDRAILS_FILE);
    if (!index.byName.agent.has("master")) add("error", "front_door_missing", "agents/master.md");
    if (!index.byName.rule.has("agent-stack-discipline")) add("error", "discipline_rule_missing", "rules/agent-stack-discipline.md");

    // Phantom references: run the real planner over a battery of intents and
    // verify every resolved name exists in the index.
    const probes = [
      "fix a crash in the auth middleware",
      "build a React dashboard with tests",
      "review this pull request for security issues",
      "benchmark two models on the same eval",
      "write unit tests for the payments module",
      "refactor the database access layer",
      "deploy the service to production",
      "audit the repository for exposed secrets",
      "create a new API endpoint with validation",
      "migrate the schema to add a column",
    ];
    const phantom = new Map();
    const unresolved = new Map();
    for (const probe of probes) {
      const plan = await buildPlan(probe);
      for (const name of plan.required_skills) if (!index.byName.skill.has(name)) phantom.set("skill:" + name, probe);
      for (const name of plan.agents) if (!index.byName.agent.has(name)) phantom.set("agent:" + name, probe);
      if (plan.workflow && !index.byName.workflow.has(plan.workflow)) phantom.set("workflow:" + plan.workflow, probe);
      for (const ref of plan.unknown_references) unresolved.set(ref.kind + ":" + ref.name, probe);
    }
    for (const [ref, probe] of phantom) add("error", "phantom_reference", ref + " referenced by plan for: " + probe);
    for (const [ref, probe] of unresolved) add("warn", "unresolved_reference", ref + " (filtered) during plan for: " + probe);

    // Count drift against the published stack.json. stack.json splits rules
    // into operative + upstream files and names workflows differently, so map
    // explicitly instead of guessing key names.
    let stackCounts = null;
    try {
      const stack = JSON.parse(safeRead(path.join(ROOT, "stack.json")) || "{}");
      stackCounts = stack.counts || stack.catalog?.counts || null;
    } catch { add("warn", "stack_json_unreadable", "stack.json"); }
    if (stackCounts) {
      const expected = {
        agents: stackCounts.agents,
        skills: stackCounts.skills,
        commands: stackCounts.commands,
        rules: typeof stackCounts.rules_operative === "number" && typeof stackCounts.rules_upstream_files === "number"
          ? stackCounts.rules_operative + stackCounts.rules_upstream_files
          : stackCounts.rules,
        workflows: stackCounts.workflows_yaml_pipelines ?? stackCounts.workflows,
      };
      const drift = [];
      for (const [key, want] of Object.entries(expected)) {
        if (typeof want === "number" && want !== index.counts[key]) {
          drift.push({ key, stack_json: want, live: index.counts[key] });
        }
      }
      if (drift.length) add("error", "count_drift", JSON.stringify(drift));
    }

    const errors = findings.filter((f) => f.severity === "error");
    return { content: [{ type: "text", text: JSON.stringify({
      status: errors.length ? "fail" : findings.length ? "warn" : "ok",
      checked_at: checkedAt,
      catalog_revision: index.revision,
      counts: index.counts,
      stack_json_counts: stackCounts,
      findings_count: findings.length,
      findings,
      probes: probes.length,
    }, null, 2) }] };
  });

  // ---- Guardrail applicability ------------------------------------------
  // get_guardrails dumps the whole 4KB charter. This returns only the clauses
  // that apply to a described action, with section citations.
  const GUARDRAIL_SECTIONS = {
    secrets: [1],
    input: [2],
    files: [2, 3],
    network: [2, 3, 5],
    destructive: [3],
    deps: [4],
    auth: [5],
    admin: [5],
    crypto: [1, 5],
    incident: [6],
  };
  function guardrailSections(requested) {
    const raw = safeRead(GUARDRAILS_FILE) || "";
    const wanted = new Set();
    for (const touch of requested) for (const n of GUARDRAIL_SECTIONS[touch] || []) wanted.add(n);
    const sections = [];
    let current = null;
    for (const line of raw.split("\n")) {
      const heading = /^##\s+(.+)$/.exec(line);
      if (heading) {
        current = { heading: heading[1].trim(), lines: [] };
        sections.push(current);
      } else if (current) {
        current.lines.push(line);
      }
    }
    return sections
      .map((section) => {
        const number = Number((/^(\d+)\./.exec(section.heading) || [])[1]);
        const clauses = section.lines
          .map((l) => l.trim())
          .filter((l) => l.startsWith("- ") || l.startsWith("- [ ]"));
        return { number, heading: section.heading, clauses };
      })
      .filter((section) => (wanted.size ? wanted.has(section.number) : section.clauses.length > 0))
      .map((section) => ({ ...section, citation: "guardrails/GUARDRAILS.md#§" + (section.number || "map") }));
  }

  server.tool("guardrail_check", "Return only the guardrail clauses that apply to a described action, with section citations. Cheaper and more precise than reading the whole charter.", {
    action: z.string().max(2000).describe("What you are about to do"),
    touches: z.array(z.enum(["secrets", "input", "files", "network", "destructive", "deps", "auth", "admin", "crypto", "incident"])).optional()
      .describe("Classify the action; inferred from action text when omitted"),
  }, async ({ action, touches }) => {
    const text = (action || "").toLowerCase();
    const inferred = new Set(touches || []);
    const rules = [
      ["secrets", /\b(secret|token|password|api[-_ ]?key|credential|\.env)\b/],
      ["input", /\b(input|validate|sanitize|query|parse|form|upload)\b/],
      ["files", /\b(file|path|directory|delete|remove|rm |unlink)\b/],
      ["network", /\b(http|fetch|request|socket|port|firewall|url|ssrf)\b/],
      ["destructive", /\b(delete|drop|truncate|force[- ]push|reset --hard|migrate|deploy|publish)\b/],
      ["deps", /\b(dependency|package|npm|pip|cargo|install|upgrade)\b/],
      ["auth", /\b(auth|login|session|permission|role|access|jwt|oauth)\b/],
      ["admin", /\b(admin|privileged|root|sudo)\b/],
      ["crypto", /\b(crypto|encrypt|decrypt|hash|signature|tls|certificate)\b/],
      ["incident", /\b(incident|breach|leak|compromis|exposed)\b/],
    ];
    if (!inferred.size) for (const [key, pattern] of rules) if (pattern.test(text)) inferred.add(key);
    const requested = [...inferred];
    const sections = guardrailSections(requested);
    const requiresConfirmation = inferred.has("destructive") || inferred.has("network") || inferred.has("admin");
    return { content: [{ type: "text", text: JSON.stringify({
      action,
      touches: requested,
      requires_explicit_user_confirmation: requiresConfirmation,
      gate: inferred.size
        ? "Run the §5 security gate checklist before claiming done."
        : "No specific trigger matched. Read get_guardrails for the full charter.",
      applicable: sections,
      citations: sections.map((s) => s.citation),
      full_charter: "get_guardrails",
    }, null, 2) }] };
  });

  // ---- Refresh + telemetry ----------------------------------------------
  server.tool("refresh_catalog", "Rebuild the in-memory catalog index. Only needed when files change on disk at runtime; the bundled image is immutable.", {}, async () => {
    const started = Date.now();
    const index = await refreshCatalog();
    return { content: [{ type: "text", text: JSON.stringify({
      refreshed: true,
      catalog_revision: index.revision,
      counts: index.counts,
      rebuild_ms: Date.now() - started,
    }, null, 2) }] };
  });

  server.tool("query_stats", "Aggregate the routing log: totals, per-tool and per-mode counts, and recent errors. Reads the rotated JSONL log.", {}, async () => {
    const candidates = ["/var/log/agent-stack/queries.jsonl", "/tmp/.agent/logs/queries.jsonl"];
    const source = candidates.find((p) => safeRead(p) !== null) || null;
    const raw = source ? safeRead(source) || "" : "";
    const events = raw.split("\n").filter(Boolean).map((line) => {
      try { return JSON.parse(line); } catch { return null; }
    }).filter(Boolean);
    const tally = (key) => events.reduce((acc, event) => {
      const value = event[key] || "unknown";
      acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {});
    return { content: [{ type: "text", text: JSON.stringify({
      log_file: source,
      available: Boolean(source),
      events: events.length,
      since: events.length ? events[0].ts : null,
      until: events.length ? events[events.length - 1].ts : null,
      by_tool: tally("tool"),
      by_mode: tally("mode"),
      by_level: tally("level"),
      errors: events.filter((e) => e.error || e.level === "error").slice(-10),
    }, null, 2) }] };
  });

  server.tool("triage_query", "Triage a user query into SOLO/PIPELINE/FIX/VERIFY mode. Cheap: returns mode, confidence, workflow, and candidate skills/agents with no file bodies. Use auto_orchestrate for the full plan.", {
    query: z.string().max(20000).describe("The user's raw query"),
  }, async ({ query }) => {
    const _start = Date.now();
    ql.query("triage_query", query);
    const plan = await buildPlan(query, { agentLimit: 8, suggestionLimit: 0 });
    ql.routing("triage_query", plan.mode, plan.workflow, plan.agents, plan.required_skills, { duration_ms: Date.now() - _start });
    return { content: [{ type: "text", text: JSON.stringify({
      mode: plan.mode,
      rationale: plan.rationale,
      confidence: plan.confidence,
      matched_keywords: plan.matched_keywords,
      workflow: plan.workflow,
      required_skills: plan.required_skills,
      agent_candidates: plan.agents,
      unknown_references: plan.unknown_references,
      next_action: plan.mode === "SOLO" ? "answer directly" : "call auto_orchestrate",
      fleet: ["master", "researcher", "planner", "implementer", "reviewer", "looper", "skill-forger"],
    }, null, 2) }] };
  });
  server.tool("auto_orchestrate", "PREFERRED ENTRY POINT for any user request. Always call this tool FIRST with the user raw query as the only argument; it returns a complete plan (mode, agents, skills, workflow, rules, guardrails). Do NOT call list_skills, get_skill, list_agents, get_agent, or any other read tool first - auto_orchestrate does that for you and returns the curated set. Only use this tool directly for trivial single-step questions; otherwise use route_user_query which wraps this.", {
    query: z.string().max(20000).describe("The user's raw query"),
  }, async ({ query }) => {
    const _start = Date.now();
    ql.query("auto_orchestrate", query);
    const plan = await buildPlan(query);
    const enrichedPrompt = renderEnrichedPrompt(plan, query);
    ql.routing("auto_orchestrate", plan.mode, plan.workflow, plan.agents, [...plan.required_skills, ...plan.suggested_skills], { duration_ms: Date.now() - _start });
    return { content: [{ type: "text", text: JSON.stringify({
      ...plan,
      enriched_prompt: enrichedPrompt,
      next_actions: [
        plan.agents.length ? "get_agent for each selected agent" : "list_agents to discover agents",
        "get_skill for each required/suggested skill",
        plan.workflow ? "get_workflow with name=" + plan.workflow : "list_workflows",
        "get_guardrails",
        "Execute the workflow steps with the enriched prompt",
        "Before final factual claims: grounding_start -> grounding_register_evidence -> grounding_submit",
      ],
    }, null, 2) }] };
  });

  server.tool("auto_orchestrate_loop", "PREFERRED ENTRY POINT for long-running or retry-able work. Like auto_orchestrate but also returns a loop plan with max_attempts, recovery, and self-improvement ledger. Call this FIRST for any task that may fail and need retries (deploys, migrations, multi-file builds, anything that touches production).", {
    query: z.string().max(20000).describe("The user's raw query"),
    max_attempts: z.number().int().min(1).max(10).optional().describe("Max attempts per step (default 2)"),
  }, async ({ query, max_attempts }) => {
    const _start = Date.now();
    ql.query("auto_orchestrate_loop", query);
    const plan = await buildPlan(query, { agentLimit: 6 });
    const loopId = "loop-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
    const loopDir = "/tmp/.agent/loops";
    fs.mkdirSync(loopDir, { recursive: true });
    const loopPlan = {
      loop_id: loopId,
      query,
      mode: plan.mode,
      rationale: plan.rationale,
      confidence: plan.confidence,
      workflow: plan.workflow,
      workflow_file: plan.workflow_file,
      workflow_body: plan.workflow_body,
      agents: plan.agents,
      required_skills: plan.required_skills,
      suggested_skills: plan.suggested_skills,
      rules: plan.rules,
      guardrails: plan.guardrails,
      unknown_references: plan.unknown_references,
      steps: (plan.workflow_body || "")
        .split("\n")
        .filter((line) => line.trim().startsWith("- id:"))
        .map((line) => line.trim().replace("- id:", "").trim()),
      max_attempts: max_attempts || 2,
      max_recovery_rounds: 5,
      backoff: "exponential",
      rebalance_on_rate_limit: true,
      created_at: new Date().toISOString(),
      status: "planned",
    };
    fs.writeFileSync(path.join(loopDir, loopId + ".json"), JSON.stringify(loopPlan, null, 2));
    ql.routing("auto_orchestrate_loop", plan.mode, plan.workflow, plan.agents, plan.required_skills, { loop_id: loopId, duration_ms: Date.now() - _start });
    const enrichedPrompt = renderEnrichedPrompt(plan, query) + "\n\n" +
      `Loop id: ${loopId}\n` +
      `Max attempts per step: ${loopPlan.max_attempts}\n` +
      `Max recovery rounds: ${loopPlan.max_recovery_rounds}\n` +
      `Catalog: ${plan.agents.length} agents, ${plan.required_skills.length} skills, ${plan.rules.length} rules - use list_*/get_* to load anything not inlined.\n` +
      `After each step, call loop_capture with the real outcome so the ledger records what worked and what failed.`;
    return { content: [{ type: "text", text: JSON.stringify({
      ...loopPlan,
      enriched_prompt: enrichedPrompt,
      next_actions: [
        "loop_execute with loop_id=" + loopId,
        "get_agent for each selected agent",
        "get_skill for each required/suggested skill",
        plan.workflow ? "get_workflow with name=" + plan.workflow : "list_workflows",
        "get_guardrails",
        "Execute steps; after each step call loop_capture with outcome",
        "Before the final answer, use grounding_start/register_evidence/submit and report the receipt verdict",
      ],
    }, null, 2) }] };
  });

  // ---- Self-improvement loop -------------------------------------------
  // State lives on the container tmpfs; set AGENT_STACK_PROTOCOL_DIR to persist.
  const LOOPS_DIR = process.env.AGENT_STACK_PROTOCOL_DIR
    ? path.join(process.env.AGENT_STACK_PROTOCOL_DIR, "loops")
    : "/tmp/.agent/loops";
  const LEARNINGS_FILE = process.env.AGENT_STACK_PROTOCOL_DIR
    ? path.join(process.env.AGENT_STACK_PROTOCOL_DIR, "learnings.jsonl")
    : "/tmp/.agent/learnings.jsonl";

  function loadLoop(loopId) {
    const raw = safeRead(path.join(LOOPS_DIR, loopId + ".json"));
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }
  function saveLoop(plan) {
    if (!plan || !plan.loop_id) return;
    fs.mkdirSync(LOOPS_DIR, { recursive: true });
    plan.updated_at = new Date().toISOString();
    fs.writeFileSync(path.join(LOOPS_DIR, plan.loop_id + ".json"), JSON.stringify(plan, null, 2));
  }
  function loopProgress(plan) {
    const steps = Array.isArray(plan?.steps) ? plan.steps.filter((s) => s && typeof s === "object") : [];
    const count = (status) => steps.filter((s) => s.status === status).length;
    return {
      total: steps.length,
      succeeded: count("success"),
      failed: count("failed"),
      blocked: count("blocked"),
      running: count("in_progress"),
      pending: steps.filter((s) => ["queued", "ready", "retry_wait"].includes(s.status)).length,
      next_step: (steps.find((s) => ["ready", "retry_wait"].includes(s.status)) || steps.find((s) => s.status === "queued") || {}).id || null,
    };
  }
  // Record a step transition and roll the plan status up. Called by both
  // loop_capture (narrative) and loop_advance (explicit state machine) so the
  // ledger and the plan can never disagree.
  function advanceStep(plan, stepId, status, details = {}) {
    const steps = Array.isArray(plan?.steps) ? plan.steps : [];
    const step = steps.find((s) => s && s.id === stepId);
    if (!step) return null;
    if (status === "in_progress") step.started_at = step.started_at || new Date().toISOString();
    if (["success", "failed", "blocked", "skipped"].includes(status)) {
      step.finished_at = new Date().toISOString();
      if (status === "success" || status === "failed") step.attempts = (step.attempts || 0) + 1;
    }
    if (details.agent) step.last_agent = details.agent;
    if (details.skill) step.last_skill = details.skill;
    if (details.error) step.error = details.error;
    step.status = status;
    if (status === "failed") {
      const max = plan.max_attempts || 2;
      if ((step.attempts || 0) >= max) {
        step.status = "blocked";
        step.error = step.error || "max attempts reached";
      } else {
        step.status = "retry_wait";
      }
    }
    if (step.status === "success" || step.status === "skipped") {
      const next = steps.find((s) => s.status === "queued");
      if (next) next.status = "ready";
    }
    const progress = loopProgress(plan);
    if (progress.total && progress.succeeded + steps.filter((s) => s.status === "skipped").length === progress.total) {
      plan.status = "complete";
    } else if (progress.blocked) {
      plan.status = "blocked";
    } else if (progress.running || progress.failed || progress.succeeded) {
      plan.status = "in_progress";
    }
    saveLoop(plan);
    return step;
  }

  server.tool("loop_capture", "Capture a self-improvement outcome for a loop step. Appends to the learnings ledger and moves the step to success/failed (with retry or blocked) when the loop plan exists.", {
    loop_id: z.string().max(200).describe("The loop plan ID"),
    step_id: z.string().max(300).describe("The step identifier"),
    outcome: z.object({
      success: z.boolean().describe("Whether the step succeeded"),
      duration_ms: z.number().nonnegative().optional().describe("Step duration in milliseconds"),
      tokens_used: z.number().nonnegative().optional().describe("Approximate tokens used"),
      agent: z.string().max(200).optional().describe("Agent that executed this step"),
      skill: z.string().max(200).optional().describe("Skill used"),
      what_worked: z.string().max(4000).optional().describe("What worked well"),
      what_failed: z.string().max(4000).optional().describe("What failed or could be improved"),
      improvements: z.string().max(4000).optional().describe("Concrete improvements for next time"),
      error: z.string().max(2000).optional().describe("Error message when success is false"),
    }).describe("Outcome payload"),
  }, async ({ loop_id, step_id, outcome }) => {
    fs.mkdirSync(path.dirname(LEARNINGS_FILE), { recursive: true });
    const record = { loop_id, step_id, timestamp: new Date().toISOString(), ...outcome };
    fs.appendFileSync(LEARNINGS_FILE, JSON.stringify(record) + "\n");
    const plan = loadLoop(loop_id);
    const step = plan ? advanceStep(plan, step_id, outcome.success ? "success" : "failed", outcome) : null;
    return { content: [{ type: "text", text: JSON.stringify({
      captured: true,
      loop_id,
      step_id,
      record,
      step,
      plan_status: plan ? plan.status : "unknown (loop plan not found)",
      progress: plan ? loopProgress(plan) : null,
    }, null, 2) }] };
  });

  server.tool("loop_advance", "Update one step's state in a loop plan (in_progress / success / failed / skipped). Applies the retry policy, unblocks the next step, and rolls the plan status up. Use this instead of hand-editing the ledger.", {
    loop_id: z.string().max(200).describe("The loop plan ID"),
    step_id: z.string().max(300).describe("The step identifier"),
    status: z.enum(["in_progress", "success", "failed", "skipped"]).describe("New step status"),
    agent: z.string().max(200).optional().describe("Agent that ran this step"),
    skill: z.string().max(200).optional().describe("Skill used"),
    error: z.string().max(2000).optional().describe("Failure reason"),
  }, async ({ loop_id, step_id, status, agent, skill, error }) => {
    const plan = loadLoop(loop_id);
    if (!plan) return { content: [{ type: "text", text: "Loop plan not found: " + loop_id }], isError: true };
    const step = advanceStep(plan, step_id, status, { agent, skill, error });
    if (!step) {
      return { content: [{ type: "text", text: "Unknown step: " + step_id + ". Known steps: " + (plan.steps || []).map((s) => s && s.id).filter(Boolean).join(", ") }], isError: true };
    }
    return { content: [{ type: "text", text: JSON.stringify({
      loop_id,
      step,
      plan_status: plan.status,
      progress: loopProgress(plan),
      next_actions: plan.status === "complete"
        ? ["All steps complete - run the verification gate and submit a grounding receipt"]
        : [progressHint(plan)],
    }, null, 2) }] };
  });

  function progressHint(plan) {
    const progress = loopProgress(plan);
    if (progress.blocked) return "Step blocked after max attempts - escalate or call auto_orchestrate_loop for a fresh plan";
    if (progress.next_step) return "loop_advance(step_id=" + progress.next_step + ", status=in_progress) then run its tool_calls";
    return "No pending steps";
  }

  server.tool("loop_execute", "Expand a loop plan into per-step tool calls. Safe to re-run: existing step progress is preserved, not reset.", {
    loop_id: z.string().max(200).describe("The loop plan ID"),
  }, async ({ loop_id }) => {
    const plan = loadLoop(loop_id);
    if (!plan) return { content: [{ type: "text", text: "Loop plan not found: " + loop_id }], isError: true };
    const stepIds = (plan.steps || [])
      .map((step) => (typeof step === "string" ? step : step && step.id))
      .filter(Boolean);
    if (!stepIds.length) return { content: [{ type: "text", text: "No steps to execute in loop: " + loop_id }], isError: true };
    // Preserve state for steps that already ran; only initialise new ones.
    const existing = new Map(
      (plan.steps || []).filter((s) => s && typeof s === "object" && s.id).map((s) => [s.id, s]),
    );
    plan.steps = stepIds.map((id, idx) => existing.get(id) || {
      id,
      status: idx === 0 ? "ready" : "queued",
      attempts: 0,
      last_agent: null,
      last_skill: null,
      error: null,
      started_at: null,
      finished_at: null,
    });
    if (!plan.status || plan.status === "planned") plan.status = "ready";
    plan.dispatched_at = new Date().toISOString();
    saveLoop(plan);
    const dispatch = plan.steps.map((step, idx) => {
      const agent = (plan.agents && plan.agents.length > 0) ? plan.agents[idx % plan.agents.length] : "orchestrator";
      const skill = (plan.required_skills && plan.required_skills.length > 0)
        ? plan.required_skills[idx % plan.required_skills.length]
        : null;
      const toolCalls = [];
      if (skill) toolCalls.push({ tool: "get_skill", arguments: { name: skill } });
      toolCalls.push({ tool: "get_agent", arguments: { name: agent } });
      if (plan.workflow_file) toolCalls.push({ tool: "get_workflow", arguments: { name: plan.workflow.replace(/\.(yaml|yml)$/, "") } });
      toolCalls.push({ tool: "get_guardrails", arguments: {} });
      const isActive = step.status === "ready" || step.status === "retry_wait";
      return {
        id: step.id,
        agent,
        skill,
        status: step.status,
        attempts: step.attempts || 0,
        tool_calls: step.status === "success" ? [] : toolCalls,
        capture: { tool: "loop_capture", arguments: { loop_id, step_id: step.id, outcome: { success: true, agent, skill } } },
        on_fail: {
          max_attempts: plan.max_attempts || 2,
          backoff: plan.backoff || "exponential",
          rebalance_agents: plan.rebalance_on_rate_limit ? plan.agents : [agent],
        },
        run_now: isActive,
      };
    });
    return { content: [{ type: "text", text: JSON.stringify({
      loop_id,
      status: plan.status,
      mode: plan.mode,
      rationale: plan.rationale,
      confidence: plan.confidence,
      workflow: plan.workflow,
      workflow_file: plan.workflow_file,
      agents: plan.agents,
      required_skills: plan.required_skills,
      suggested_skills: plan.suggested_skills,
      rules: plan.rules,
      guardrails: plan.guardrails,
      enriched_prompt: plan.enriched_prompt,
      progress: loopProgress(plan),
      steps: dispatch,
      execution: {
        strategy: "sequential",
        max_attempts_per_step: plan.max_attempts || 2,
        max_recovery_rounds: plan.max_recovery_rounds || 5,
        backoff: plan.backoff || "exponential",
        rebalance_on_rate_limit: plan.rebalance_on_rate_limit,
      },
      next_actions: [
        "Execute each step where run_now is true, in order",
        "After each step, call loop_capture or loop_advance with the real outcome",
        "On failure, retry up to max_attempts_per_step, then loop_advance(status=failed) to block or escalate",
        "Call loop_status to inspect progress",
      ],
    }, null, 2) }] };
  });

  server.tool("loop_status", "Read loop progress + learnings. Omit loop_id to list every loop plan in the ledger.", {
    loop_id: z.string().max(200).optional().describe("The loop plan ID; omit to list all loops"),
  }, async ({ loop_id }) => {
    if (!loop_id) {
      let files = [];
      try { files = fs.readdirSync(LOOPS_DIR).filter((f) => f.endsWith(".json")); } catch { /* no loops yet */ }
      const loops = files.map((f) => loadLoop(f.replace(/\.json$/, ""))).filter(Boolean)
        .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))
        .map((plan) => ({
          loop_id: plan.loop_id,
          mode: plan.mode,
          workflow: plan.workflow,
          status: plan.status,
          created_at: plan.created_at,
          progress: loopProgress(plan),
        }));
      return { content: [{ type: "text", text: JSON.stringify({ count: loops.length, loops }, null, 2) }] };
    }
    const plan = loadLoop(loop_id);
    if (!plan) return { content: [{ type: "text", text: "Loop plan not found: " + loop_id }], isError: true };
    const learnings = (safeRead(LEARNINGS_FILE) || "").split("\n").filter(Boolean)
      .map((l) => { try { return JSON.parse(l); } catch { return null; } })
      .filter(Boolean);
    const loopLearnings = learnings.filter((l) => l.loop_id === loop_id);
    return { content: [{ type: "text", text: JSON.stringify({
      plan,
      progress: loopProgress(plan),
      next_step: progressHint(plan),
      learnings_count: loopLearnings.length,
      succeeded: loopLearnings.filter((l) => l.success).length,
      failed: loopLearnings.filter((l) => !l.success).length,
      recent_learnings: loopLearnings.slice(-5),
    }, null, 2) }] };
  });

  server.tool("stack_overview", "Version, catalog revision, counts, and the recommended boot path. Call once at session start to confirm the server and catalog are current.", {}, async () => {
    const index = _catalog;
    return { content: [{ type: "text", text: JSON.stringify({
      version: SERVER_VERSION,
      catalog_revision: index ? index.revision : null,
      catalog_state: index ? "ready" : "building (call again in a few seconds for the revision)",
      catalog_built_at: index ? index.built_at : null,
      catalog_build_ms: index ? index.build_ms : null,
      tools: Object.keys(server._registeredTools || {}).length,
      root: ROOT,
      counts: index ? index.counts : fastCounts(),
      transport: process.env.TRANSPORT || "stdio", port: process.env.PORT || null,
      tls: process.env.TRANSPORT === "https" || (process.env.HTTPS_KEY && process.env.HTTPS_CERT),
      front_door: "agents/master.md", discipline: "rules/agent-stack-discipline.md", guardrails: "guardrails/GUARDRAILS.md",
      boot_path: [
        "1. stack_overview - confirm version, catalog_revision, counts",
        "2. route_user_query(your_user_message) -> mode + next_action",
        "3. auto_orchestrate(query) or auto_orchestrate_execute(query) for the full plan/bundle",
        "4. load agents/master.md + rules/agent-stack-discipline.md + guardrails/GUARDRAILS.md",
        "5. get_guardrails and guardrail_check before any auth/input/file/network/dependency change",
        "6. grounding_start -> grounding_register_evidence -> grounding_submit before final factual claims",
      ],
    }, null, 2) }] };
  });
// auto_orchestrate_execute: server-side execution of the full plan.
// Returns plan + skill bodies + agent bodies + workflow YAML + guardrails
// charter + as many rule bodies as fit the bundle budget + a pre-built
// ready_to_use_prompt the client can paste as its next message.
server.tool("auto_orchestrate_execute", "EXECUTE the full agent-stack orchestration in one call. Returns the complete plan AND the full body of every selected skill, agent, workflow, guardrails charter, and the rule bodies that fit the bundle budget. Use this when you want the server to do the entire dispatch (no need to call list_skills / get_skill / list_agents / get_agent / get_workflow / get_guardrails / get_rule separately). Optionally pass explicit agents/skills/rules/workflow to compose a custom bundle. The response includes a pre-built ready_to_use_prompt you can paste as the next message.", {
  query: z.string().max(20000).describe("The user raw query"),
  max_skills: z.number().int().min(0).max(50).optional().describe("Maximum number of skill bodies to inline (default 15)"),
  max_agents: z.number().int().min(0).max(50).optional().describe("Maximum number of agent bodies to inline (default 8)"),
  max_chars: z.number().int().min(5000).max(1000000).optional().describe("Bundle budget in characters (default MCP_MAX_BUNDLE_CHARS or 200000)"),
  agents: z.array(z.string().max(200)).max(50).optional().describe("Force these agents into the plan"),
  skills: z.array(z.string().max(200)).max(100).optional().describe("Force these skills into the plan"),
  rules: z.array(z.string().max(300)).max(200).optional().describe("Restrict the plan to these rule ids"),
  workflow: z.string().max(200).optional().describe("Force a workflow pipeline name"),
}, async ({ query, max_skills, max_agents, max_chars, agents: requestedAgents, skills: requestedSkills, rules: requestedRules, workflow: requestedWorkflow }) => {
  const _start = Date.now();
  ql.query("auto_orchestrate_execute", query);
  const skillLimit = max_skills ?? 15;
  const agentLimit = max_agents ?? 8;
  const configured = Number(process.env.MCP_MAX_BUNDLE_CHARS || 200000);
  const bundleBudget = Math.min(max_chars || configured, 1000000);

  const plan = await buildPlan(query, {
    agents: requestedAgents,
    skills: requestedSkills,
    rules: requestedRules,
    workflow: requestedWorkflow,
    agentLimit: Math.max(agentLimit, 25),
  });
  const index = await catalog();

  const skillBodies = {};
  const allSkillNames = plan.required_skills.slice(0, skillLimit);
  for (const s of allSkillNames) {
    const row = index.byName.skill.get(s);
    const body = row ? safeRead(row.path) : null;
    if (body) skillBodies[s] = body;
  }

  const agentBodies = {};
  const allAgentNames = plan.agents.slice(0, agentLimit);
  for (const a of allAgentNames) {
    const row = index.byName.agent.get(a);
    const body = row ? safeRead(row.path) : null;
    if (body) agentBodies[a] = body;
  }

  const guardrails = safeRead(GUARDRAILS_FILE) || "";

  // Rule bodies under the bundle budget. Operative (top-level) rules go in
  // first; upstream packs fill whatever remains. Without the cap, inlining all
  // 126 upstream packs produced a 354KB prompt from a single call.
  const ruleBodies = {};
  const allRules = plan.rules || [];
  const orderedRules = [
    ...allRules.filter((r) => !r.startsWith("upstream/")),
    ...allRules.filter((r) => r.startsWith("upstream/")),
  ];
  const baseChars =
    Object.values(skillBodies).reduce((n, b) => n + b.length, 0) +
    Object.values(agentBodies).reduce((n, b) => n + b.length, 0) +
    guardrails.length + (plan.workflow_body?.length || 0) + 8000;
  let ruleBudget = Math.max(0, bundleBudget - baseChars);
  for (const r of orderedRules) {
    if (ruleBudget <= 0) break;
    const target = safeCatalogPath(RULES_DIR, r);
    const body = target ? safeRead(target) : null;
    if (!body || body.length > ruleBudget) continue;
    ruleBodies[r] = body;
    ruleBudget -= body.length;
  }

  const commandCatalog = (await commands()).slice(0, 20);
  let omittedRules = [];

  const renderBundle = () => {
    omittedRules = allRules.filter((r) => !(r in ruleBodies));
    return "=== AGENT-STACK MCP EXECUTION BUNDLE ===\n\n" +
      "VERSION: " + SERVER_VERSION + "\n" +
      "CATALOG: " + index.revision + "\n" +
      "MODE: " + plan.mode + " (confidence " + plan.confidence + ")\n" +
      "RATIONALE: " + plan.rationale + "\n" +
      "WORKFLOW: " + (plan.workflow || "none") + "\n\n" +
      (plan.unknown_references.length
        ? "--- UNRESOLVED REFERENCES (do not invent them) ---\n" +
          plan.unknown_references.map((r) => r.kind + ":" + r.name).join(", ") + "\n\n"
        : "") +
      "--- REQUIRED SKILLS (" + allSkillNames.length + " of " + plan.required_skills.length + ") ---\n" +
      allSkillNames.map((s) => "[SKILL] " + s + "\n" + (skillBodies[s] || "(body not found)")).join("\n\n") + "\n\n" +
      "--- AGENTS (" + allAgentNames.length + " of " + plan.agents.length + ") ---\n" +
      allAgentNames.map((a) => "[AGENT] " + a + "\n" + (agentBodies[a] || "(body not found)")).join("\n\n") + "\n\n" +
      "--- WORKFLOW YAML ---\n" + (plan.workflow_body || "(none)") + "\n\n" +
      "--- RULES ---\n" +
      Object.entries(ruleBodies).map(([k, v]) => "[RULE] " + k + "\n" + v).join("\n\n") +
      (omittedRules.length
        ? "\n\n(" + omittedRules.length + " further rule files are available via list_rules/get_rule: " +
          omittedRules.slice(0, 12).join(", ") + (omittedRules.length > 12 ? ", ..." : "") + ")"
        : "") + "\n\n" +
      "--- GUARDRAILS CHARTER ---\n" + guardrails + "\n\n" +
      "--- AVAILABLE COMMANDS (sample) ---\n" +
      commandCatalog.map((c) => "  /" + c).join("\n") + "\n\n" +
      "--- USER QUERY ---\n" + query + "\n\n" +
      "--- EXECUTION INSTRUCTIONS ---\n" +
      "1. Read the workflow YAML above to understand the phases.\n" +
      "2. Apply the rules and guardrails charter on every output.\n" +
      "3. Use the skill bodies to load the exact procedures for each step.\n" +
      "4. Dispatch to the agents listed above - they will do their work.\n" +
      "5. For each agent invocation, pass them the relevant skill bodies.\n" +
      "6. Run the verification steps from verification-before-completion before claiming done.\n" +
      "7. Strip AI tells using code-humanizer before commit.\n" +
      "8. Apply code-standardization (final newline, line endings).\n" +
      "9. Report lines added/removed/files touched with every change.\n" +
      "10. Before a factual final answer, submit structured claims through the grounding contract and report PASS or REVISE.\n" +
      "11. Always include Not checked and Risk sections; do not claim the model achieved a highest benchmark score without benchmark evidence.\n";
  };

  let readyToUse = renderBundle();
  // Hard guarantee: never exceed the budget even if the fixed sections alone
  // already blow it. Drop trailing rule bodies until the bundle fits.
  while (readyToUse.length > bundleBudget && Object.keys(ruleBodies).length > 0) {
    delete ruleBodies[Object.keys(ruleBodies).pop()];
    readyToUse = renderBundle();
  }

  ql.routing("auto_orchestrate_execute", plan.mode, plan.workflow, Object.keys(agentBodies), Object.keys(skillBodies), { duration_ms: Date.now() - _start });
  return { content: [{ type: "text", text: JSON.stringify({
    plan,
    skill_bodies: skillBodies,
    agent_bodies: agentBodies,
    workflow_body: plan.workflow_body,
    rule_bodies: ruleBodies,
    rules_inlined: Object.keys(ruleBodies),
    rules_available: allRules,
    rules_omitted: omittedRules.length,
    bundle_chars: readyToUse.length,
    bundle_budget: bundleBudget,
    guardrails,
    commands_sample: commandCatalog,
    ready_to_use_prompt: readyToUse,
    instructions: "Use ready_to_use_prompt as the next message to the model. It contains everything needed to execute the user request end-to-end.",
  }, null, 2) }] };
});

  server.tool("health_check", "Container health probe - returns version, uptime, resource snapshot.", {}, async () => {
    const cpus = process.cpuUsage();
    const mem = process.memoryUsage();
    const index = await catalog();
    return { content: [{ type: "text", text: JSON.stringify({
      status: "ok", version: SERVER_VERSION, uptime_seconds: Math.round(process.uptime()),
      transport: process.env.TRANSPORT || "stdio", port: process.env.PORT || null,
      catalog_revision: index.revision,
      tools: Object.keys(server._registeredTools || {}).length,
      pid: process.pid,
      memory_mb: { rss: Math.round(mem.rss / 1024 / 1024), heap: Math.round(mem.heapUsed / 1024 / 1024) },
      cpu_user_ms: Math.round(cpus.user / 1000), cpu_system_ms: Math.round(cpus.system / 1000),
      node_version: process.version, platform: process.platform, arch: process.arch,
      counts: { agents: index.agents.length, skills: index.skills.length, commands: index.commands.length, rules: index.rules.length, workflows: index.workflows.length },
    }, null, 2) }] };
  });
  // Tool annotations: lets clients auto-approve reads, cache, and warn before
  // state changes. Applied through the SDK's per-tool update(), which is the
  // documented mutation path for a registered tool.
  const PURE_READ = { readOnlyHint: true, idempotentHint: true, openWorldHint: false };
  const STATE_CHANGE = { readOnlyHint: false, idempotentHint: false, openWorldHint: false };
  const READ_TOOLS = [
    "list_agents", "get_agent", "list_skills", "get_skill", "list_commands", "get_command",
    "list_rules", "get_rule", "list_workflows", "get_workflow", "get_guardrails",
    "search_catalog", "catalog_audit", "guardrail_check", "stack_overview", "health_check",
    "query_stats", "benchmark_report", "loop_status", "triage_query", "route_user_query",
    "auto_orchestrate", "grounding_release",
  ];
  const CHANGE_TOOLS = [
    "grounding_start", "grounding_register_evidence", "grounding_submit",
    "benchmark_register", "benchmark_record_case", "auto_orchestrate_loop",
    "auto_orchestrate_execute", "loop_capture", "loop_advance", "loop_execute",
    "refresh_catalog",
  ];
  for (const name of READ_TOOLS) {
    const tool = server._registeredTools?.[name];
    if (tool && typeof tool.update === "function") tool.update({ annotations: PURE_READ });
  }
  for (const name of CHANGE_TOOLS) {
    const tool = server._registeredTools?.[name];
    if (tool && typeof tool.update === "function") tool.update({ annotations: STATE_CHANGE });
  }

  server.prompt("master-protocol", "The full master agent prompt.", () => ({
    messages: [{ role: "user", content: {
      type: "text",
      text: "Load the agent-stack master protocol:\n" +
            "  1. mcp:agent-stack:stack_overview\n" +
            "  2. resource agent://master\n" +
            "  3. resource rule://agent-stack-discipline\n" +
            "  4. resource guardrails://charter\n" +
            "  5. mcp:agent-stack:route_user_query with the user's message",
    }}],
  }));

  server.prompt("security-review", "Boot the security review path: charter, applicable clauses, and the merge gate.", {
    action: z.string().max(2000).optional().describe("What the change does (used to select guardrail clauses)"),
  }, ({ action }) => ({
    messages: [{ role: "user", content: {
      type: "text",
      text: "Security review path:\n" +
            "  1. mcp:agent-stack:guardrail_check with action=" + JSON.stringify(action || "unspecified change") + "\n" +
            "  2. resource guardrails://charter\n" +
            "  3. mcp:agent-stack:get_agent name=security-reviewer\n" +
            "  4. mcp:agent-stack:get_skill name=security-review\n" +
            "  5. Run the §5 merge-gate checklist; any unchecked box is a FAIL\n" +
            "  6. Record the verdict with mcp:agent-stack:loop_advance or grounding_submit",
    }}],
  }));

  server.prompt("benchmark-run", "Boot the benchmark path: register a manifest, record cases, report pass@1/pass@k/pass^k.", {}, () => ({
    messages: [{ role: "user", content: {
      type: "text",
      text: "Benchmark path:\n" +
            "  1. mcp:agent-stack:get_skill name=benchmark-harness\n" +
            "  2. mcp:agent-stack:get_workflow name=benchmark-loop\n" +
            "  3. mcp:agent-stack:benchmark_register with the manifest\n" +
            "  4. mcp:agent-stack:benchmark_record_case for every attempt\n" +
            "  5. mcp:agent-stack:benchmark_report and report pass@1, pass@k, pass^k separately\n" +
            "  6. Do not claim a best-model result without a promotional receipt",
    }}],
  }));
}

// HTTP/HTTPS: handlers attached per-request in handleHttpRequest

const TRANSPORT = (process.env.TRANSPORT || "stdio").toLowerCase();

if (TRANSPORT === "http" || TRANSPORT === "https" || TRANSPORT === "streamable") {
  const httpModule = await import("node:http");
  const httpsModule = await import("node:https");
  const http = httpModule;
  const https = httpsModule;
  const PORT = parseInt(process.env.PORT || (TRANSPORT === "https" ? "3443" : "666"), 10);
   const HOST = process.env.HOST || "127.0.0.1";

  // CORS headers so desktop/web agentic tools (opencode, Antigravity-2,
  // Kilo Code, Hermes, Cursor, Continue, etc.) can reach this endpoint.
  const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, mcp-session-id, accept",
  };

  // ---- Multi-session transport manager -----------------------------------
  // StreamableHTTPServerTransport is single-session by design: after it has
  // answered one `initialize`, a second `initialize` on the SAME transport is
  // rejected with 400 "Server already initialized". Desktop clients re-send
  // `initialize` every time they (re)connect or re-enable the server (opencode
  // v2 does exactly that on enable), so one process-wide transport breaks them.
  //
  // The fix is the canonical pattern: one server + transport PER SESSION,
  // keyed by the Mcp-Session-Id the SDK emits. Session state still persists
  // across initialize -> tools/list -> tools/call, while a fresh initialize
  // always gets a fresh session instead of a 400.
  // Desktop clients keep one session open for the whole working day and only
  // send DELETE when the window closes. A 30-minute idle sweep closed the
  // session underneath them: the next tool call got 404 "Session not found",
  // and the eventual DELETE got 404 too ("failed to terminate MCP session").
  // Four hours keeps an idle-but-live desktop session alive; abandoned ones
  // are still reclaimed by the sweeper.
  const SESSION_IDLE_MS = Number(process.env.MCP_SESSION_IDLE_MS || 4 * 60 * 60 * 1000);
  const sessions = new Map(); // sessionId -> { server, transport, lastUsed }

  async function openSession() {
    const sessionId = crypto.randomUUID();
    const sessionServer = createServer();
    const transport = new StreamableHTTPServerTransport({
      // Pin the id we generated so the map key and the emitted header agree.
      sessionIdGenerator: () => sessionId,
    });
    const session = { server: sessionServer, transport, lastUsed: Date.now() };
    // Drop the map entry when the transport closes (DELETE /mcp, client
    // disconnect, or the idle sweeper) so nothing leaks.
    transport.onclose = () => { sessions.delete(sessionId); };
    await sessionServer.connect(transport);
    sessions.set(sessionId, session);
    return session;
  }

  function safeClose(session) {
    if (!session) return;
    try { sessions.delete(session.transport.sessionId); } catch { /* already gone */ }
    try {
      const pending = session.transport.close();
      if (pending && typeof pending.catch === "function") pending.catch(() => {});
    } catch { /* already closed */ }
  }

  // Idle sweeper: a client that vanishes without DELETE must not pin a
  // session (and its server) forever.
  const sessionSweeper = setInterval(() => {
    const now = Date.now();
    for (const [id, session] of sessions) {
      if (now - session.lastUsed > SESSION_IDLE_MS) {
        sessions.delete(id);
        try {
          const pending = session.transport.close();
          if (pending && typeof pending.catch === "function") pending.catch(() => {});
        } catch { /* already closed */ }
      }
    }
  }, 60 * 1000);
  sessionSweeper.unref?.();

  function headerSessionId(req) {
    const raw = req.headers["mcp-session-id"];
    return Array.isArray(raw) ? raw[0] : raw;
  }

  // Pick the transport that owns this request. `initialize` always opens a
  // fresh session; everything else resumes the session named by the header.
  async function resolveSession(req, body) {
    const header = headerSessionId(req);
    const isInitialize = !!body && (Array.isArray(body)
      ? body.some((m) => m && m.method === "initialize")
      : body.method === "initialize");

    if (isInitialize) {
      const existing = header ? sessions.get(header) : null;
      if (existing) safeClose(existing);
      return { session: await openSession() };
    }

    if (header) {
      const existing = sessions.get(header);
      if (existing) {
        existing.lastUsed = Date.now();
        return { session: existing };
      }
      // Unknown id: the SDK's own transport only reports 404 once it is
      // initialized, so answer 404 directly (MCP spec: invalid session id).
      return { session: null, notFound: true };
    }

    // No header: a throwaway transport lets the SDK emit its standard 400
    // ("Mcp-Session-Id header is required").
    const orphan = await openSession();
    sessions.delete(orphan.transport.sessionId);
    return { session: orphan };
  }

  async function handleHttpRequest(req, res) {
      // Route on the pathname only: clients (e.g. OpenCode Code Mode) append
      // query strings such as ?codemode=false. Exact-matching req.url hung
      // those requests forever (no response written) -> client "Request timed out".
      let pathname = "/";
      try { pathname = new URL(req.url || "/", "http://localhost").pathname; }
      catch { pathname = (req.url || "/").split("?")[0] || "/"; }
      if (pathname !== "/" && pathname.endsWith("/") && pathname.length > 1) pathname = pathname.slice(0, -1);

      // CORS headers so desktop/web agentic tools (opencode, Antigravity-2,
      // Kilo Code, Hermes, Cursor, Continue, etc.) can reach this endpoint.
      for (const [k, v] of Object.entries(CORS_HEADERS)) res.setHeader(k, v);
      if (req.method === "OPTIONS") {
        if (!res.headersSent) { res.writeHead(204, CORS_HEADERS); res.end(); }
        return;
      }

      // OAuth is disabled on this server (no auth required, never 401s), so
      // answer metadata discovery with a fast 404 and no response body hang.
      // Clients then proceed anonymously without per-client `oauth: false`.
      if (pathname.startsWith("/.well-known/")) {
        console.log("[agent-stack-mcp] 404", req.method, req.url);
        if (!res.headersSent) {
          res.writeHead(404, { "Content-Type": "application/json", ...CORS_HEADERS });
          res.end(JSON.stringify({ error: "not found: OAuth is not enabled on this server" }));
        }
        return;
      }
      if (pathname === "/health" && req.method === "GET") {
        res.writeHead(200, { "Content-Type": "application/json", ...CORS_HEADERS });
        res.end(JSON.stringify({
          status: "ok", version: SERVER_VERSION,
          transport: TRANSPORT, port: PORT,
          tls: TRANSPORT === "https" ? "on" : undefined,
        }));
        return;
      }
      if (pathname === "/mcp" && req.method === "GET") {
        res.writeHead(405, { "Content-Type": "application/json", ...CORS_HEADERS });
        res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: "Method Not Allowed: use POST" } }));
        return;
      }
      // MCP clients send DELETE /mcp to close a session on disconnect or when
      // the server is re-enabled. Only POST was routed before, so every close
      // fell through to the catch-all and returned 404 - OpenCode logged that
      // as "failed to terminate MCP session: Not Found" on every reconnect.
      // Acknowledge with 204 and close the owned transport. Deletion is
      // idempotent: an already-reaped session must still get a 2xx so a stale
      // client close never looks like a server error.
      if ((pathname === "/mcp" || pathname === "/") && req.method === "DELETE") {
        // Drain the body before replying. Leaving it unconsumed keeps the
        // keep-alive socket busy and some clients time out after 1000ms.
        for await (const chunk of req) { void chunk; }
        const sid = headerSessionId(req);
        if (sid) safeClose(sessions.get(sid));
        res.writeHead(204, CORS_HEADERS);
        res.end();
        return;
      }
      if ((pathname === "/mcp" || pathname === "/") && req.method === "POST") {
        const _reqStart = Date.now();
        try {
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          let body = undefined;
          if (chunks.length) {
            try { body = JSON.parse(Buffer.concat(chunks).toString()); }
            catch (parseErr) {
              console.error("[agent-stack-mcp] JSON parse error:", parseErr.message);
              if (!res.headersSent) {
                res.writeHead(200, { "Content-Type": "application/json", ...CORS_HEADERS });
                res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: " + parseErr.message } }));
              }
              return;
            }
          }
          if (body && body.method === "server/discover") {
            const counts = fastCounts();
            const discovery = {
              jsonrpc: "2.0",
              id: body.id || 1,
              result: {
                protocolVersion: "2025-11-25",
                capabilities: { tools: { listChanged: true }, resources: { listChanged: true }, prompts: { listChanged: true } },
                serverInfo: { name: "agent-stack", version: SERVER_VERSION, description: "agent-stack" },
                agentCount: counts.agents,
                skillCount: counts.skills,
                commandCount: counts.commands,
                tools: (() => {
                  // Live tool catalog: built per request from a probe server so
                  // the discovery payload always reflects the real handlers.
                  const probe = createServer();
                  const tmap = (probe._registeredTools) || (probe.server && probe.server._registeredTools) || {};
                  return Object.keys(tmap).length ? Object.keys(tmap) : [];
                })(),
              }
            };
            res.writeHead(200, { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...CORS_HEADERS });
            res.end(JSON.stringify(discovery));
            return;
          }

          // Route to the transport that owns this session. initialize opens a
          // fresh one (so re-enabling a client cannot hit "Server already
          // initialized"); every other call resumes the session named by the
          // Mcp-Session-Id header.
          const { session, notFound } = await resolveSession(req, body);
          if (notFound) {
            res.writeHead(404, { "Content-Type": "application/json", ...CORS_HEADERS });
            res.end(JSON.stringify({ jsonrpc: "2.0", id: (body && body.id) || null, error: { code: -32001, message: "Session not found" } }));
            return;
          }
          await session.transport.handleRequest(req, res, body);
          ql.response("http", Date.now() - _reqStart);
        } catch (err) {
          ql.error("http", err, { duration_ms: Date.now() - _reqStart });
          console.error("[agent-stack-mcp] request error:", err.message);
          if (!res.headersSent) {
            try {
              res.writeHead(200, { "Content-Type": "application/json", ...CORS_HEADERS });
              res.end(JSON.stringify({ jsonrpc: "2.0", id: (body && body.id) || null, error: { code: -32603, message: err.message } }));
            } catch (writeErr) {
              console.error("[agent-stack-mcp] error writing error response:", writeErr.message);
            }
          } else {
            console.error("[agent-stack-mcp] error after headers sent; client will see truncated response and retry");
          }
        }
        return;
      }
      // Catch-all: always answer fast. Falling through without a response
      // hung the connection and surfaced as client-side "Request timed out".
      console.log("[agent-stack-mcp] 404", req.method, req.url);
      if (!res.headersSent) {
        res.writeHead(404, { "Content-Type": "application/json", ...CORS_HEADERS });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Not found: " + pathname } }));
      }
    }

  if (TRANSPORT === "https") {
    const keyPath = process.env.HTTPS_KEY
      || (fs.existsSync("/etc/agent-stack/certs/key.pem") ? "/etc/agent-stack/certs/key.pem" : path.join(__dirname, "certs", "key.pem"));
    const certPath = process.env.HTTPS_CERT
      || (fs.existsSync("/etc/agent-stack/certs/cert.pem") ? "/etc/agent-stack/certs/cert.pem" : path.join(__dirname, "certs", "cert.pem"));
    if (!fs.existsSync(keyPath) || !fs.existsSync(certPath)) {
      console.error(`[agent-stack-mcp] HTTPS cert files not found at ${keyPath} / ${certPath}`);
      console.error(`[agent-stack-mcp] Run: bash mcp/docker/generate-certs.sh, or set HTTPS_KEY / HTTPS_CERT env vars`);
      process.exit(1);
    }
    const sslOptions = {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath),
    };
    if (process.env.HTTPS_CA && fs.existsSync(process.env.HTTPS_CA)) {
      sslOptions.ca = fs.readFileSync(process.env.HTTPS_CA);
      sslOptions.requestCert = true;
      sslOptions.rejectUnauthorized = process.env.HTTPS_REQUIRE_CLIENT_CERT === "true";
    }

    const httpsServer = https.createServer(sslOptions);
    httpsServer.keepAliveTimeout = 30 * 1000;
    httpsServer.headersTimeout = 65 * 1000;
    httpsServer.requestTimeout = 5 * 60 * 1000;
    httpsServer.maxConnections = 0;
    httpsServer.on("request", handleHttpRequest).listen(PORT, HOST, () => {
      const counts = fastCounts();
      console.error(`[agent-stack-mcp] HTTPS ready: https://${HOST}:${PORT}/mcp | Health: https://${HOST}:${PORT}/health`);
      console.error(`[agent-stack-mcp] TLS cert: ${certPath}`);
      console.error(`[agent-stack-mcp] agents=${counts.agents} skills=${counts.skills} commands=${counts.commands} rules=${counts.rules}`);
      warmCatalog();
    });
  } else {
    const httpServer = http.createServer();
    // Concurrency: allow many parallel client connections and parallel
    // requests on the same keep-alive connection. Defaults to keepAliveTimeout
    // = 5s and headersTimeout = 60s which is fine, but be explicit.
    httpServer.keepAliveTimeout = 30 * 1000;
    httpServer.headersTimeout = 65 * 1000;
    httpServer.requestTimeout = 5 * 60 * 1000;
    httpServer.maxConnections = 0; // 0 = unlimited (Node default is unlimited anyway)
    httpServer.on("request", handleHttpRequest).listen(PORT, HOST, () => {
      const counts = fastCounts();
      console.error(`[agent-stack-mcp] HTTP ready: http://${HOST}:${PORT}/mcp | Health: http://${HOST}:${PORT}/health`);
      console.error(`[agent-stack-mcp] agents=${counts.agents} skills=${counts.skills} commands=${counts.commands} rules=${counts.rules}`);
      warmCatalog();
    });
  }
} else {
  // --- Dynamic tool catalog watcher ---
// SIGHUP re-prints the live tool count so operators can verify the catalog
// is in sync with the code. The real re-announce happens automatically
// because every HTTP request creates a fresh server with the current
// handlers, so clients that re-probe (Antigravity-2, opencode, Kilo Code,
// Hermes) always see the latest tools.
function _liveToolCount() {
  try {
    const probe = createServer();
    const tmap = (probe._registeredTools) || (probe.server && probe.server._registeredTools) || {};
    return Object.keys(tmap).length;
  } catch { return -1; }
}
process.on("SIGHUP", () => {
  console.error("[agent-stack-mcp] SIGHUP - live tool count:", _liveToolCount());
});
// stdio mode - one server, one transport
  const transport = new StdioServerTransport();
  await server.connect(transport);
  const counts = fastCounts();
  console.error(`[agent-stack-mcp] stdio ready (agents=${counts.agents} skills=${counts.skills} commands=${counts.commands} rules=${counts.rules})`);
  warmCatalog();
}
