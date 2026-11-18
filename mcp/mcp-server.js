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
let _catalogRevisionCache = null;
function catalogRevision() {
  // The catalog is immutable for the lifetime of a container image, so hash it
  // once. Recomputing on every grounding_start cost ~3.4s over 2k files.
  if (_catalogRevisionCache) return _catalogRevisionCache;
  const files = [];
  const collect = (dir) => {
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const target = path.join(dir, entry.name);
      if (entry.isDirectory()) collect(target);
      else if (entry.isFile()) files.push(target);
    }
  };
  for (const dir of [AGENTS_DIR, SKILLS_DIR, COMMANDS_DIR, RULES_DIR, WORKFLOWS_DIR, path.dirname(GUARDRAILS_FILE)]) collect(dir);
  files.sort();
  const digest = crypto.createHash("sha256");
  for (const file of files) { digest.update(path.relative(ROOT, file)); digest.update(fs.readFileSync(file)); }
  _catalogRevisionCache = `sha256:${digest.digest("hex")}`;
  return _catalogRevisionCache;
}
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
const WORKFLOWS_DIR = path.join(ROOT, "workflows");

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
function parseFrontmatter(content) {
  const m = content?.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!m) return { data: {}, body: content || "" };
  try { return { data: yaml.load(m[1]) || {}, body: content.slice(m[0].length) }; } catch { return { data: {}, body: content }; }
}
function summary(text, max = 200) { const s = (text || "").replace(/\s+/g, " ").trim(); return s.length <= max ? s : s.slice(0, max - 3) + "..."; }
function agents() { return listFiles(AGENTS_DIR, ".md").map(f => f.replace(".md", "")); }
function skills() { return listDirs(SKILLS_DIR); }
function commands() { return listFiles(COMMANDS_DIR, ".md").map(f => f.replace(".md", "")); }
function rules() { return listFilesRecursive(RULES_DIR, ".md"); }
function workflows() { const dir = path.join(WORKFLOWS_DIR, "pipelines"); return listFiles(dir, ".yaml").concat(listFiles(dir, ".yml")); }

let SERVER_VERSION = "1.2.1";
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
    const candidates = [safeCatalogPath(RULES_DIR, name + ".md"), safeCatalogPath(RULES_DIR, name)].filter(Boolean);
    for (const c of candidates) {
      const content = safeRead(c);
      if (content) return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: content }] };
    }
    throw new Error("Rule not found: " + name);
  });
  server.resource("guardrails", "guardrails://charter", async (uri) => {
    return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: safeRead(GUARDRAILS_FILE) || "" }] };
  });
  server.resource("workflow", new ResourceTemplate("workflow://{name}", { list: undefined }), async (uri, { name }) => {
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
    const session = groundingStore.startSession({ ...input, catalog_revision: input.catalog_revision || catalogRevision() });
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
  }, async (input) => ({ content: [{ type: "text", text: JSON.stringify(groundingStore.registerBenchmark({ ...input, candidate_revision: input.candidate_revision || catalogRevision() }), null, 2) }] }));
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
    const rows = agents().map(n => {
      const c = safeRead(path.join(AGENTS_DIR, n + ".md")) || "";
      const { data } = parseFrontmatter(c);
      return { name: n, description: data.description || "", mode: data.mode || "subagent" };
    });
    return { content: [{ type: "text", text: JSON.stringify({ count: rows.length, agents: rows }, null, 2) }] };
  });
  server.tool("get_agent", "Get the full definition of a single agent.", { name: z.string() }, async ({ name }) => {
    const target = safeCatalogPath(AGENTS_DIR, name + ".md");
    const c = target ? safeRead(target) : null;
    if (!c) return { content: [{ type: "text", text: "Agent not found: " + name }], isError: true };
    return { content: [{ type: "text", text: c }] };
  });
  server.tool("list_skills", "List all available skills with descriptions.", {
    query: z.string().optional().describe("Optional search query"),
  }, async ({ query }) => {
    let rows = skills().map(n => {
      const c = safeRead(path.join(SKILLS_DIR, n, "SKILL.md")) || "";
      const { data } = parseFrontmatter(c);
      return { name: n, description: data.description || "" };
    });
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
    const rows = commands().map(n => {
      const c = safeRead(path.join(COMMANDS_DIR, n + ".md")) || "";
      const { data } = parseFrontmatter(c);
      return { name: n, description: data.description || summary(c).slice(0, 120) };
    });
    return { content: [{ type: "text", text: JSON.stringify({ count: rows.length, commands: rows }, null, 2) }] };
  });
  server.tool("get_command", "Get the full body of a slash command.", { name: z.string() }, async ({ name }) => {
    const target = safeCatalogPath(COMMANDS_DIR, name + ".md");
    const c = target ? safeRead(target) : null;
    if (!c) return { content: [{ type: "text", text: "Command not found: " + name }], isError: true };
    return { content: [{ type: "text", text: c }] };
  });
  server.tool("list_rules", "List all rule files.", {}, async () => {
    const top = listFiles(RULES_DIR, ".md");
    const up = listFilesRecursive(path.join(RULES_DIR, "upstream"), ".md");
    return { content: [{ type: "text", text: JSON.stringify({ top_level: top, upstream: up, total: top.length + up.length }, null, 2) }] };
  });
  server.tool("get_rule", "Get the body of a rule file.", { name: z.string() }, async ({ name }) => {
    for (const c of [safeCatalogPath(RULES_DIR, name + ".md"), safeCatalogPath(RULES_DIR, name),
                     safeCatalogPath(RULES_DIR, "upstream", name + ".md"), safeCatalogPath(RULES_DIR, "upstream", name)].filter(Boolean)) {
      const content = safeRead(c);
      if (content) return { content: [{ type: "text", text: content }] };
    }
    return { content: [{ type: "text", text: "Rule not found: " + name }], isError: true };
  });
  server.tool("get_guardrails", "The binding cybersecurity charter.", {}, async () => {
    return { content: [{ type: "text", text: safeRead(GUARDRAILS_FILE) || "GUARDRAILS.md missing" }] };
  });
  server.tool("list_workflows", "List all canonical workflow pipelines.", {}, async () => {
    const rows = workflows().map(f => {
      const c = safeRead(path.join(WORKFLOWS_DIR, "pipelines", f)) || "";
      const { data } = parseFrontmatter(c);
      return { name: f.replace(/\.(yaml|yml)$/, ""), description: data.description || summary(c).slice(0, 120) };
    });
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
  server.tool("triage_query", "Triage a user query into SOLO/PIPELINE/FIX/VERIFY mode.", {
    query: z.string().describe("The user's raw query"),
  }, async ({ query }) => {
    const _start = Date.now();
    ql.query("triage_query", query);
    const q = (query || "").toLowerCase();
    let mode = "SOLO", rationale = "Small question / explanation - handle directly.";
    const req = ["minimal-diff"];
    if (/\b(fix|bug|error|broken|fail|crash|wrong|regression)\b/.test(q)) {
      mode = "FIX"; rationale = "Bug report -> workflows/pipelines/fix-defect.yaml";
      req.push("systematic-debugging", "test-driven-development");
    } else if (/\b(review|verify|check|audit|gate|validate)\b/.test(q)) {
      mode = "VERIFY"; rationale = "Review/verify -> workflows/pipelines/verify-loop.yaml";
      req.push("verification-before-completion", "code-review");
    } else if (/\b(benchmark|evaluate|measure)\b/.test(q)) {
      mode = "PIPELINE"; rationale = "Evaluation request -> workflows/pipelines/benchmark-loop.yaml";
      req.push("benchmark-harness");
    } else if (/\b(build|implement|add|new feature|refactor|create|migrate|integrate)\b/.test(q)) {
      mode = "PIPELINE"; rationale = "Non-trivial build -> workflows/pipelines/spec-to-code.yaml";
      req.push("spec-driven-workflow", "writing-plans");
    } else if (q.length > 200) {
      mode = "PIPELINE"; rationale = "Long / multi-step query - run as a pipeline.";
    }
    const alwaysRequired = ["minimal-diff", "code-standardization"];
    const codeKeywords = /\b(code|implement|build|create|refactor|modify|edit|change|fix|update|add|remove|delete|write|generate|restructure|migrate|integrate)\b/;
    const needsHumanizer = codeKeywords.test(q);
    let requiredSet = [...new Set([...req, ...alwaysRequired, ...(needsHumanizer ? ["code-humanizer"] : [])])];
    const stackExpanded = expandStack(query);
    requiredSet = [...new Set([...requiredSet, ...stackExpanded.skills, "test-driven-development", "verification-before-completion", "verification-loop", "intent-driven-development", "minimal-review", "evidence-first-answering"])];
    const suggested = skills().filter(s => {
      const kw = s.replace(/-/g, " ").toLowerCase();
      const already = new Set([...requiredSet]);
      if (already.has(s)) return false;
      return kw.includes(q) || q.includes(kw);
    }).slice(0, 10);
    const triageWorkflow = /\b(benchmark|evaluate|measure)\b/.test(q) ? "benchmark-loop" : mode === "FIX" ? "fix-defect" : mode === "VERIFY" ? "verify-loop" : mode === "PIPELINE" ? "spec-to-code" : null;
    ql.routing("triage_query", mode, triageWorkflow, [], requiredSet, { duration_ms: Date.now() - _start });
    return { content: [{ type: "text", text: JSON.stringify({
      mode, rationale,
      workflow: triageWorkflow,
      required_skills: requiredSet, suggested_skills: suggested,
      fleet: ["master", "researcher", "planner", "implementer", "reviewer", "looper", "skill-forger"],
    }, null, 2) }] };
  });
  server.tool("auto_orchestrate", "PREFERRED ENTRY POINT for any user request. Always call this tool FIRST with the user raw query as the only argument; it returns a complete plan (mode, agents, skills, workflow, rules, guardrails). Do NOT call list_skills, get_skill, list_agents, get_agent, or any other read tool first - auto_orchestrate does that for you and returns the curated set. Only use this tool directly for trivial single-step questions; otherwise use route_user_query which wraps this.", {
    query: z.string().describe("The user's raw query"),
  }, async ({ query }) => {
    const _start = Date.now();
    ql.query("auto_orchestrate", query);
    const q = (query || "").toLowerCase();
    let mode = "SOLO", rationale = "Small question / explanation - handle directly.";
    const req = ["minimal-diff"];
    let workflow = null;
    if (/\b(fix|bug|error|broken|fail|crash|wrong|regression)\b/.test(q)) {
      mode = "FIX"; rationale = "Bug report -> workflows/pipelines/fix-defect.yaml";
      req.push("systematic-debugging", "test-driven-development");
      workflow = "fix-defect";
    } else if (/\b(review|verify|check|audit|gate|validate)\b/.test(q)) {
      mode = "VERIFY"; rationale = "Review/verify -> workflows/pipelines/verify-loop.yaml";
      req.push("verification-before-completion", "code-review");
      workflow = "verify-loop";
    } else if (/\b(benchmark|evaluate|measure)\b/.test(q)) {
      mode = "PIPELINE"; rationale = "Evaluation request -> workflows/pipelines/benchmark-loop.yaml";
      req.push("benchmark-harness");
      workflow = "benchmark-loop";
    } else if (/\b(build|implement|add|new feature|refactor|create|migrate|integrate)\b/.test(q)) {
      mode = "PIPELINE"; rationale = "Non-trivial build -> workflows/pipelines/spec-to-code.yaml";
      req.push("spec-driven-workflow", "writing-plans");
      workflow = "spec-to-code";
    } else if (q.length > 200) {
      mode = "PIPELINE"; rationale = "Long / multi-step query - run as a pipeline.";
      workflow = "spec-to-code";
    }
    const alwaysRequired = ["minimal-diff", "code-standardization"];
    const codeKeywords = /\b(code|implement|build|create|refactor|modify|edit|change|fix|update|add|remove|delete|write|generate|restructure|migrate|integrate)\b/;
    const needsHumanizer = codeKeywords.test(q);
    let requiredSet = [...new Set([...req, ...alwaysRequired, ...(needsHumanizer ? ["code-humanizer"] : [])])];
    const stackExpanded = expandStack(query);
    requiredSet = [...new Set([...requiredSet, ...stackExpanded.skills, "test-driven-development", "verification-before-completion", "verification-loop", "intent-driven-development", "minimal-review", "evidence-first-answering"])];
    const suggested = skills().filter(s => {
      const kw = s.replace(/-/g, " ").toLowerCase();
      return kw.includes(q) || q.includes(kw);
    }).slice(0, 10);
    const baseAgentNames = ["orchestrator", "planner", "implementer", "reviewer", "verifier", "test-engineer", "qa-tester", "code-reviewer", "debugger", "build-error-resolver", "e2e-runner", "security-reviewer", "performance-optimizer", "doc-updater", "code-simplifier", "agent-evaluator", "benchmark-engineer", "evidence-auditor", "loop-operator", "skill-forger", "harness-optimizer", ...stackExpanded.agents];
    const agentCandidates = [...new Set(baseAgentNames)].filter(n => agents().includes(n)).filter(n => {
      const cf = safeRead(path.join(AGENTS_DIR, n + ".md")) || "";
      const { data } = parseFrontmatter(cf);
      const desc = (data.description || "").toLowerCase();
      const qwords = q.split(/\W+/).filter(Boolean);
      const dwords = desc.split(/\W+/).filter(Boolean);
      const overlap = qwords.filter(w => dwords.includes(w)).length;
      return overlap > 0 || stackExpanded.agents.includes(n) || n === 'orchestrator' || n.toLowerCase().includes(q);
    });
    const guardrails = safeRead(GUARDRAILS_FILE) || "";
    const workflowFiles = workflows();
    const selectedWorkflow = workflow ? workflowFiles.find(f => f.replace(/\.(yaml|yml)$/, "").includes(workflow)) : null;
    const workflowBody = selectedWorkflow ? safeRead(path.join(WORKFLOWS_DIR, "pipelines", selectedWorkflow)) : null;
    const ruleFiles = rules();
    const enrichedPrompt = `You are operating in ${mode} mode.\n` +
      (agentCandidates.length ? `Primary agent candidates: ${agentCandidates.join(", ")}.\n` : "") +
      `Required skills: ${requiredSet.join(", ")}.\n` +
      (suggested.length ? `Suggested skills: ${suggested.join(", ")}.\n` : "") +
      (workflow ? `Workflow: ${workflow}.\n` : "") +
      `Guardrails: ${guardrails ? "Active - see get_guardrails" : "None"}.\n` +
      `Rules: ${ruleFiles.length} rules available via list_rules/get_rule.\n` +
      `Accuracy contract: use grounding_start, grounding_register_evidence, and grounding_submit before final factual claims.\n` +
      `\nUser query:\n${query}\n` +
      `\nExecute using the selected agents, skills, workflow, rules, and guardrails.`;
    ql.routing("auto_orchestrate", mode, workflow, agentCandidates, [...requiredSet, ...suggested], { duration_ms: Date.now() - _start });
    return { content: [{ type: "text", text: JSON.stringify({
      mode, rationale, workflow, workflow_file: selectedWorkflow || null, workflow_body: workflowBody,
      agents: agentCandidates, required_skills: requiredSet, suggested_skills: suggested,
      rules: ruleFiles, guardrails: guardrails ? "GUARDRAILS.md loaded" : "missing",
      enriched_prompt: enrichedPrompt,
      next_actions: [
        "get_agent for each selected agent",
        "get_skill for each required/suggested skill",
        workflow ? "get_workflow with name=" + workflow : "list_workflows",
        "get_guardrails",
        "Execute the workflow steps with the enriched prompt",
      ]
    }, null, 2) }] };
  });

  server.tool("auto_orchestrate_loop", "PREFERRED ENTRY POINT for long-running or retry-able work. Like auto_orchestrate but also returns a loop plan with max_attempts, recovery, and self-improvement ledger. Call this FIRST for any task that may fail and need retries (deploys, migrations, multi-file builds, anything that touches production).", {
    query: z.string().describe("The user's raw query"),
  }, async ({ query }) => {
    const _start = Date.now();
    ql.query("auto_orchestrate_loop", query);
    const q = (query || "").toLowerCase();
    let mode = "SOLO", rationale = "Small question / explanation - handle directly.";
    const req = ["minimal-diff"];
    let workflow = null;
    if (/\b(fix|bug|error|broken|fail|crash|wrong|regression)\b/.test(q)) {
      mode = "FIX"; rationale = "Bug report -> workflows/pipelines/fix-defect.yaml";
      req.push("systematic-debugging", "test-driven-development");
      workflow = "fix-defect";
    } else if (/\b(review|verify|check|audit|gate|validate)\b/.test(q)) {
      mode = "VERIFY"; rationale = "Review/verify -> workflows/pipelines/verify-loop.yaml";
      req.push("verification-before-completion", "code-review");
      workflow = "verify-loop";
    } else if (/\b(build|implement|add|new feature|refactor|create|migrate|integrate)\b/.test(q)) {
      mode = "PIPELINE"; rationale = "Non-trivial build -> workflows/pipelines/spec-to-code.yaml";
      req.push("spec-driven-workflow", "writing-plans");
      workflow = "spec-to-code";
    } else if (q.length > 200) {
      mode = "PIPELINE"; rationale = "Long / multi-step query - run as a pipeline.";
      workflow = "spec-to-code";
    }
    const alwaysRequired = ["minimal-diff", "code-standardization"];
    const codeKeywords = /\b(code|implement|build|create|refactor|modify|edit|change|fix|update|add|remove|delete|write|generate|restructure|migrate|integrate)\b/;
    const needsHumanizer = codeKeywords.test(q);
    let requiredSet = [...new Set([...req, ...alwaysRequired, ...(needsHumanizer ? ["code-humanizer"] : [])])];
    const stackExpanded = expandStack(query);
    requiredSet = [...new Set([...requiredSet, ...stackExpanded.skills, "test-driven-development", "verification-before-completion", "verification-loop", "intent-driven-development", "minimal-review", "evidence-first-answering"])];
    const suggested = skills().filter(s => {
      const kw = s.replace(/-/g, " ").toLowerCase();
      const already = new Set([...requiredSet]);
      if (already.has(s)) return false;
      return kw.includes(q) || q.includes(kw);
    }).slice(0, 10);
    const orchestrator = "orchestrator";
    const agentCandidates = [orchestrator, ...agents().filter(n => n !== orchestrator)].filter(n => {
      const desc = (parseFrontmatter(safeRead(path.join(AGENTS_DIR, n + ".md")) || "").data.description || "").toLowerCase();
      const qwords = q.split(/\W+/).filter(Boolean);
      const dwords = desc.split(/\W+/).filter(Boolean);
      const overlap = qwords.filter(w => dwords.includes(w)).length;
      return overlap > 0 || n === orchestrator || n.toLowerCase().includes(q);
    }).slice(0, 5);
    const guardrails = safeRead(GUARDRAILS_FILE) || "";
    const workflowFiles = workflows();
    const selectedWorkflow = workflow ? workflowFiles.find(f => f.replace(/\.(yaml|yml)$/, "").includes(workflow)) : null;
    const workflowBody = selectedWorkflow ? safeRead(path.join(WORKFLOWS_DIR, "pipelines", selectedWorkflow)) : null;
    const ruleFiles = rules();
    const loopId = "loop-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
    const loopDir = "/tmp/.agent/loops";
    fs.mkdirSync(loopDir, { recursive: true });
    const loopPlan = {
      loop_id: loopId,
      query,
      mode,
      workflow,
      agents: agentCandidates,
      required_skills: requiredSet,
      suggested_skills: suggested,
      rules: ruleFiles,
      guardrails: guardrails ? "GUARDRAILS.md loaded" : "missing",
      workflow_file: selectedWorkflow || null,
      workflow_body: workflowBody,
      steps: workflowBody ? workflowBody.split("\n").filter(l => l.trim().startsWith("- id:")).map(l => l.trim().replace("- id: ", "").trim()) : [],
      max_attempts: 2,
      max_recovery_rounds: 5,
      backoff: "exponential",
      rebalance_on_rate_limit: true,
      created_at: new Date().toISOString(),
      status: "planned",
    };
    fs.writeFileSync(path.join(loopDir, loopId + ".json"), JSON.stringify(loopPlan, null, 2));
    ql.routing("auto_orchestrate_loop", mode, workflow, agentCandidates, requiredSet, { loop_id: loopId, duration_ms: Date.now() - _start });
    const enrichedPrompt = `You are operating in ${mode} mode.\n` +
      `Primary agents: ${agentCandidates.join(", ")}.\n` +
      `All agents: ${agents().length} available via list_agents/get_agent.\n` +
      `Required skills: ${requiredSet.join(", ")}.\n` +
      (suggested.length ? `Suggested skills: ${suggested.join(", ")}.\n` : "") +
      (workflow ? `Workflow: ${workflow}.\n` : "") +
      `All skills: ${skills().length} available via list_skills/get_skill.\n` +
      `All commands: ${commands().length} available via list_commands/get_command.\n` +
      `Rules: ${ruleFiles.length} rules available via list_rules/get_rule.\n` +
      `Guardrails: ${guardrails ? "Active - see get_guardrails" : "None"}.\n` +
      `Accuracy contract: use grounding_start, grounding_register_evidence, and grounding_submit before final factual claims.\n` +
      `Workflows: ${workflowFiles.length} available via list_workflows/get_workflow.\n` +
      `\nUser query:\n${query}\n` +
      `\nExecute using the selected agents, skills, workflow, rules, and guardrails.\n` +
      `When in doubt, use list_* tools to discover full catalogs and get_* tools to load details.\n` +
      `After each step, call loop_capture with the actual outcome for self-improvement.\n` +
      `Loop ID: ${loopId}\n` +
      `Max attempts per step: 2\n` +
      `Max recovery rounds: 5\n` +
      `Recovery: preserve partial output, anchor last complete step, resume from loop-recovery ledger.`;
    return { content: [{ type: "text", text: JSON.stringify({
      ...loopPlan,
      enriched_prompt: enrichedPrompt,
      next_actions: [
        "loop_status with loop_id=" + loopId,
        "get_agent for each selected agent",
        "get_skill for each required/suggested skill",
        workflow ? "get_workflow with name=" + workflow : "list_workflows",
        "get_guardrails",
       "Execute steps; after each step call loop_capture with outcome",
       "Before the final answer, use grounding_start/register_evidence/submit and report the receipt verdict",
      ]
    }, null, 2) }] };
  });

  server.tool("loop_capture", "Capture self-improvement outcome for a loop step.", {
    loop_id: z.string().describe("The loop plan ID"),
    step_id: z.string().describe("The step identifier"),
    outcome: z.object({
      success: z.boolean().describe("Whether the step succeeded"),
      duration_ms: z.number().optional().describe("Step duration in milliseconds"),
      tokens_used: z.number().optional().describe("Approximate tokens used"),
      agent: z.string().optional().describe("Agent that executed this step"),
      skill: z.string().optional().describe("Skill used"),
      what_worked: z.string().optional().describe("What worked well"),
      what_failed: z.string().optional().describe("What failed or could be improved"),
      improvements: z.string().optional().describe("Concrete improvements for next time"),
    }).describe("Outcome payload"),
  }, async ({ loop_id, step_id, outcome }) => {
    const learningsDir = "/tmp/.agent";
    fs.mkdirSync(learningsDir, { recursive: true });
    const record = {
      loop_id,
      step_id,
      timestamp: new Date().toISOString(),
      ...outcome,
    };
    fs.appendFileSync(path.join(learningsDir, "learnings.jsonl"), JSON.stringify(record) + "\n");
    return { content: [{ type: "text", text: JSON.stringify({ captured: true, loop_id, step_id, record }, null, 2) }] };
  });

  server.tool("loop_execute", "Execute a loop plan with step tracking, retry, and rate-limit rebalance.", {
    loop_id: z.string().describe("The loop plan ID"),
  }, async ({ loop_id }) => {
    const planPath = "/tmp/.agent/loops/" + loop_id + ".json";
    const rawPlan = safeRead(planPath);
    if (!rawPlan) return { content: [{ type: "text", text: "Loop plan not found: " + loop_id }], isError: true };
    const plan = JSON.parse(rawPlan);
    if (!plan.steps || !plan.steps.length) return { content: [{ type: "text", text: "No steps to execute in loop: " + loop_id }], isError: true };
    // Steps are strings on the first run and objects after it; normalize so a
    // retry/resume never replaces ids with object references.
    const stepIds = (plan.steps || [])
      .map((step) => (typeof step === "string" ? step : step && step.id))
      .filter(Boolean);
    if (!stepIds.length) return { content: [{ type: "text", text: "No steps to execute in loop: " + loop_id }], isError: true };
    const steps = stepIds.map((stepId, idx) => ({
      id: stepId,
      status: idx === 0 ? "ready" : "queued",
      attempts: 0,
      last_agent: null,
      last_skill: null,
      error: null,
      started_at: null,
      finished_at: null,
    }));
    plan.steps = steps;
    plan.status = "ready";
    plan.dispatched_at = new Date().toISOString();
    fs.writeFileSync(planPath, JSON.stringify(plan, null, 2));
    const learningsDir = "/tmp/.agent";
    fs.mkdirSync(learningsDir, { recursive: true });
    const dispatch = plan.steps.map((step, idx) => {
      const agent = (plan.agents && plan.agents.length > 0) ? plan.agents[idx % plan.agents.length] : "orchestrator";
      const skill = (plan.required_skills && plan.required_skills.length > 0) ? plan.required_skills[0] : null;
      const toolCalls = [];
      if (skill) toolCalls.push({ tool: "get_skill", arguments: { name: skill } });
      toolCalls.push({ tool: "get_agent", arguments: { name: agent } });
      if (plan.workflow_file) toolCalls.push({ tool: "get_workflow", arguments: { name: plan.workflow.replace(/\.(yaml|yml)$/, "") } });
      toolCalls.push({ tool: "get_guardrails", arguments: {} });
      return {
        id: step.id,
        agent,
        skill,
        status: idx === 0 ? "next" : "queued",
        tool_calls: toolCalls,
        capture: { tool: "loop_capture", arguments: { loop_id, step_id: step.id, outcome: { success: true, agent, skill } } },
        on_fail: {
          max_attempts: plan.max_attempts || 2,
          backoff: plan.backoff || "exponential",
          rebalance_agents: plan.rebalance_on_rate_limit ? plan.agents : [agent],
        },
      };
    });
    return { content: [{ type: "text", text: JSON.stringify({
      loop_id,
      status: "ready",
      mode: plan.mode,
      workflow: plan.workflow,
      workflow_file: plan.workflow_file,
      agents: plan.agents,
      required_skills: plan.required_skills,
      suggested_skills: plan.suggested_skills,
      rules: plan.rules,
      guardrails: plan.guardrails,
      enriched_prompt: plan.enriched_prompt,
      steps: dispatch,
      execution: {
        strategy: "sequential",
        max_attempts_per_step: plan.max_attempts || 2,
        max_recovery_rounds: plan.max_recovery_rounds || 5,
        backoff: plan.backoff || "exponential",
        rebalance_on_rate_limit: plan.rebalance_on_rate_limit,
      },
      next_actions: [
        "Execute each step's tool_calls in order",
        "After each step, call loop_capture with the actual outcome",
        "On failure, retry up to max_attempts_per_step, then call loop_execute to resume/escalate",
        "Call loop_status with loop_id=" + loop_id + " to inspect progress",
      ],
    }, null, 2) }] };
  });

  server.tool("loop_status", "Read loop progress ledger and learnings summary.", {
    loop_id: z.string().describe("The loop plan ID"),
  }, async ({ loop_id }) => {
    const planPath = "/tmp/.agent/loops/" + loop_id + ".json";
    const plan = safeRead(planPath) ? JSON.parse(safeRead(planPath)) : null;
    if (!plan) return { content: [{ type: "text", text: "Loop plan not found: " + loop_id }], isError: true };
    const learningsPath = "/tmp/.agent/learnings.jsonl";
    const learningsRaw = safeRead(learningsPath) || "";
    const learnings = learningsRaw.split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    const loopLearnings = learnings.filter(l => l.loop_id === loop_id);
    const succeeded = loopLearnings.filter(l => l.success).length;
    const failed = loopLearnings.filter(l => !l.success).length;
    return { content: [{ type: "text", text: JSON.stringify({
      plan,
      learnings_count: loopLearnings.length,
      succeeded,
      failed,
      recent_learnings: loopLearnings.slice(-5),
    }, null, 2) }] };
  });

  server.tool("stack_overview", "Counts + recommended boot path. Call once at session start.", {}, async () => ({
    content: [{ type: "text", text: JSON.stringify({
      root: ROOT,
      counts: { agents: agents().length, skills: skills().length, commands: commands().length, rules: rules().length, workflows: workflows().length },
      transport: process.env.TRANSPORT || "stdio", port: process.env.PORT || null,
      tls: process.env.TRANSPORT === "https" || (process.env.HTTPS_KEY && process.env.HTTPS_CERT),
      front_door: "agents/master.md", discipline: "rules/agent-stack-discipline.md", guardrails: "guardrails/GUARDRAILS.md",
      boot_path: [
        "1. load agents/master.md (the front door)",
        "2. load rules/agent-stack-discipline.md",
        "3. load guardrails/GUARDRAILS.md (mandatory before claiming done)",
        "4. triage_query(your_user_message) -> mode",
        "5. load matching skills + dispatch subagents per mode",
      ],
    }, null, 2) }],
  }));
// auto_orchestrate_execute: server-side execution of the full plan.
// Returns the complete bundle of: plan + all skill bodies + all agent
// bodies + the workflow YAML + the guardrails charter + all rule bodies
// + a pre-built ready_to_use_prompt the IDE model can paste as its
// next message. This is the "do it all" tool - one call gives the
// IDE model everything it needs to execute the user request end-to-end.
server.tool("auto_orchestrate_execute", "EXECUTE the full agent-stack orchestration in one call. Returns the complete plan AND the full body of every selected skill, agent, workflow, guardrails charter, and the rule bodies that fit the bundle budget. Use this when you want the server to do the entire dispatch (no need to call list_skills / get_skill / list_agents / get_agent / get_workflow / get_guardrails / get_rule separately). The response includes a pre-built ready_to_use_prompt you can paste as the next message.", {
  query: z.string().describe("The user raw query"),
  max_skills: z.number().optional().describe("Maximum number of skill bodies to inline (default 15)"),
  max_agents: z.number().optional().describe("Maximum number of agent bodies to inline (default 8)"),
}, async ({ query, max_skills, max_agents }) => {
  const _start = Date.now();
  ql.query("auto_orchestrate_execute", query);
  const skillLimit = max_skills || 15;
  const agentLimit = max_agents || 8;

  // Inline plan computation (mirrors auto_orchestrate logic)
  const qlLocal = (query || "").toLowerCase();
  let pMode = "SOLO", pWorkflow = null, pRationale = "Small question / explanation - handle directly.";
  const pReq = ["minimal-diff"];
  if (/\b(fix|bug|error|broken|fail|crash|wrong|regression)\b/.test(qlLocal)) {
    pMode = "FIX"; pWorkflow = "fix-defect"; pRationale = "Bug report";
    pReq.push("systematic-debugging", "test-driven-development");
  } else if (/\b(review|verify|check|audit|gate|validate)\b/.test(qlLocal)) {
    pMode = "VERIFY"; pWorkflow = "verify-loop"; pRationale = "Review/verify";
    pReq.push("verification-before-completion", "code-review");
  } else if (/\b(benchmark|evaluate|measure)\b/.test(qlLocal)) {
    pMode = "PIPELINE"; pWorkflow = "benchmark-loop"; pRationale = "Evaluation request";
    pReq.push("benchmark-harness");
  } else if (/\b(build|implement|add|new feature|refactor|create|migrate|integrate)\b/.test(qlLocal)) {
    pMode = "PIPELINE"; pWorkflow = "spec-to-code"; pRationale = "Non-trivial build";
    pReq.push("spec-driven-workflow", "writing-plans");
  } else if (qlLocal.length > 200) {
    pMode = "PIPELINE"; pWorkflow = "spec-to-code"; pRationale = "Long query";
  }
  const pAlways = ["minimal-diff", "code-standardization"];
  const pCodeKw = /\b(code|implement|build|create|refactor|modify|edit|change|fix|update|add|remove|delete|write|generate|restructure|migrate|integrate)\b/;
  const pNeedsHum = pCodeKw.test(qlLocal);
  let pReqSet = [...new Set([...pReq, ...pAlways, ...(pNeedsHum ? ["code-humanizer"] : [])])];
  const pStack = expandStack(query);
  pReqSet = [...new Set([...pReqSet, ...pStack.skills, "test-driven-development", "verification-before-completion", "verification-loop", "intent-driven-development", "minimal-review", "evidence-first-answering"])];
  const baseAgents = ["orchestrator", "planner", "implementer", "reviewer", "verifier", "test-engineer", "qa-tester", "code-reviewer", "debugger", "build-error-resolver", "e2e-runner", "security-reviewer", "performance-optimizer", "doc-updater", "code-simplifier", "agent-evaluator", "benchmark-engineer", "evidence-auditor", "loop-operator", "skill-forger", "harness-optimizer", ...pStack.agents];
  const pAgents = [...new Set(baseAgents)].filter(n => agents().includes(n));
  const pWfs = workflows();
  const pWFile = pWorkflow ? pWfs.find(f => f.replace(/\.(yaml|yml)$/, "").includes(pWorkflow)) : null;
  const pWBody = pWFile ? safeRead(path.join(WORKFLOWS_DIR, "pipelines", pWFile)) : null;
  const plan = {
    mode: pMode, rationale: pRationale, workflow: pWorkflow,
    workflow_file: pWFile || null, workflow_body: pWBody,
    agents: pAgents, required_skills: pReqSet, suggested_skills: [],
    rules: rules(), guardrails: safeRead(GUARDRAILS_FILE) ? "GUARDRAILS.md loaded" : "missing"
  };

  // Step 2: Load full bodies of all required + suggested skills
  const skillBodies = {};
  const allSkillNames = [...new Set(plan.required_skills)].slice(0, skillLimit);
  for (const s of allSkillNames) {
    const body = safeRead(path.join(SKILLS_DIR, s, "SKILL.md")) || safeRead(path.join(SKILLS_DIR, s + ".md"));
    if (body) skillBodies[s] = body;
  }

  // Step 3: Load full bodies of all agents
  const agentBodies = {};
  const allAgentNames = plan.agents.slice(0, agentLimit);
  for (const a of allAgentNames) {
    const body = safeRead(path.join(AGENTS_DIR, a + ".md"));
    if (body) agentBodies[a] = body;
  }

  // Step 4: Guardrails charter
  const guardrails = safeRead(GUARDRAILS_FILE) || "";

  // Step 5: Rule bodies under a bundle budget. Operative (top-level) rules go
  // in first; upstream packs fill whatever remains. Without the cap, inlining
  // all 126 upstream packs produced a 354KB prompt from a single call.
  const bundleBudget = Number(process.env.MCP_MAX_BUNDLE_CHARS || 200000);
  const baseChars =
    Object.values(skillBodies).reduce((n, b) => n + b.length, 0) +
    Object.values(agentBodies).reduce((n, b) => n + b.length, 0) +
    guardrails.length + (plan.workflow_body?.length || 0) + 8000;
  const ruleBodies = {};
  const allRules = plan.rules || [];
  const orderedRules = [
    ...allRules.filter((r) => !r.startsWith("upstream/")),
    ...allRules.filter((r) => r.startsWith("upstream/")),
  ];
  let ruleBudget = Math.max(0, bundleBudget - baseChars);
  for (const r of orderedRules) {
    if (ruleBudget <= 0) break;
    const target = safeCatalogPath(RULES_DIR, r);
    const body = target ? safeRead(target) : null;
    if (!body || body.length > ruleBudget) continue;
    ruleBodies[r] = body;
    ruleBudget -= body.length;
  }
  const omittedRules = allRules.filter((r) => !(r in ruleBodies));

  // Step 6: Available commands
  const commandCatalog = commands().slice(0, 20);

  // Step 7: Build the ready-to-use execution prompt
  const readyToUse = "=== AGENT-STACK MCP EXECUTION BUNDLE ===\n\n" +
    "MODE: " + plan.mode + "\n" +
    "RATIONALE: " + plan.rationale + "\n" +
    "WORKFLOW: " + (plan.workflow || "none") + "\n\n" +
    "--- REQUIRED SKILLS (" + allSkillNames.length + ") ---\n" +
    allSkillNames.map(s => "[SKILL] " + s + "\n" + (skillBodies[s] || "(body not found)")).join("\n\n") + "\n\n" +
    "--- AGENTS (" + allAgentNames.length + ") ---\n" +
    allAgentNames.map(a => "[AGENT] " + a + "\n" + (agentBodies[a] || "(body not found)")).join("\n\n") + "\n\n" +
    "--- WORKFLOW YAML ---\n" + (plan.workflow_body || "(none)") + "\n\n" +
    "--- RULES ---\n" +
    Object.entries(ruleBodies).map(([k, v]) => "[RULE] " + k + "\n" + v).join("\n\n") +
    (omittedRules.length
      ? "\n\n(" + omittedRules.length + " further rule files are available via list_rules/get_rule: " +
        omittedRules.slice(0, 12).join(", ") + (omittedRules.length > 12 ? ", ..." : "") + ")"
      : "") + "\n\n" +
    "--- GUARDRAILS CHARTER ---\n" + guardrails + "\n\n" +
    "--- AVAILABLE COMMANDS (sample) ---\n" +
    commandCatalog.map(c => "  /" + c).join("\n") + "\n\n" +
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

  ql.routing("auto_orchestrate_execute", plan.mode, plan.workflow, Object.keys(agentBodies), Object.keys(skillBodies), { duration_ms: Date.now() - _start });
  return { content: [{ type: "text", text: JSON.stringify({
    plan,
    skill_bodies: skillBodies,
    agent_bodies: agentBodies,
    workflow_body: plan.workflow_body,
    rule_bodies: ruleBodies,
    rules_inlined: Object.keys(ruleBodies),
    rules_available: allRules,
    bundle_chars: readyToUse.length,
    guardrails,
    commands_sample: commandCatalog,
    ready_to_use_prompt: readyToUse,
    instructions: "Use ready_to_use_prompt as the next message to the model. It contains everything needed to execute the user request end-to-end."
  }, null, 2) }] };
});

  server.tool("health_check", "Container health probe - returns version, uptime, resource snapshot.", {}, async () => {
    const cpus = process.cpuUsage();
    const mem = process.memoryUsage();
    return { content: [{ type: "text", text: JSON.stringify({
      status: "ok", version: SERVER_VERSION, uptime_seconds: Math.round(process.uptime()),
      transport: process.env.TRANSPORT || "stdio", port: process.env.PORT || null,
      pid: process.pid,
      memory_mb: { rss: Math.round(mem.rss / 1024 / 1024), heap: Math.round(mem.heapUsed / 1024 / 1024) },
      cpu_user_ms: Math.round(cpus.user / 1000), cpu_system_ms: Math.round(cpus.system / 1000),
      node_version: process.version, platform: process.platform, arch: process.arch,
      counts: { agents: agents().length, skills: skills().length, commands: commands().length, rules: rules().length, workflows: workflows().length },
    }, null, 2) }] };
  });
  server.prompt("master-protocol", "The full master agent prompt.", () => ({
    messages: [{ role: "user", content: {
      type: "text",
      text: "Load the agent-stack master protocol:\n" +
            "  1. mcp:agent-stack:stack_overview\n" +
            "  2. resource agent://master\n" +
            "  3. resource rule://agent-stack-discipline\n" +
            "  4. resource guardrails://charter\n" +
            "  5. mcp:agent-stack:triage_query with the user's message",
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

  // Per-request handler: creates a fresh McpServer + transport for each call.
  // This is the correct stateless pattern for the MCP Streamable HTTP spec.
  async function handleHttpRequest(req, res) {
    // Route on the pathname only: clients (e.g. OpenCode Code Mode) append
    // query strings such as ?codemode=false. Exact-matching req.url hung
    // those requests forever (no response written) -> client "Request timed out".
    let pathname = "/";
    try { pathname = new URL(req.url || "/", "http://localhost").pathname; }
    catch { pathname = (req.url || "/").split("?")[0] || "/"; }
    if (pathname !== "/" && pathname.endsWith("/") && pathname.length > 1) pathname = pathname.slice(0, -1);

    // OAuth is disabled on this server (no auth required, never 401s), so
    // answer metadata discovery with a fast 404 and no response body hang.
    // Clients then proceed anonymously without per-client `oauth: false`.
    if (pathname.startsWith("/.well-known/")) {
      console.log("[agent-stack-mcp] 404", req.method, req.url);
      if (!res.headersSent) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "not found: OAuth is not enabled on this server" }));
      }
      return;
    }
    if (pathname === "/health" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        status: "ok", version: SERVER_VERSION,
        transport: TRANSPORT, port: PORT,
        tls: TRANSPORT === "https" ? "on" : undefined,
      }));
      return;
    }
    // console.log("[agent-stack-mcp] incoming", req.method, req.url, req.headers);
    if (pathname === "/mcp" && req.method === "GET") {
      res.writeHead(405, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message: "Method Not Allowed: use POST" } }));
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
              res.writeHead(200, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: " + parseErr.message } }));
            }
            return;
          }
        }
        if (body && body.method === "server/discover") {
          const discovery = {
            jsonrpc: "2.0",
            id: body.id || 1,
            result: {
              protocolVersion: "2025-11-25",
              capabilities: { tools: { listChanged: true }, resources: { listChanged: true }, prompts: { listChanged: true } },
              serverInfo: { name: "agent-stack", version: SERVER_VERSION, description: "agent-stack" },
              agentCount: agents().length,
              skillCount: skills().length,
              commandCount: commands().length,
              tools: (() => {
                // Live tool catalog: built per request from a probe server so
                // the discovery payload always reflects the real handlers.
                const probe = createServer();
                const tmap = (probe._registeredTools) || (probe.server && probe.server._registeredTools) || {};
                return Object.keys(tmap).length ? Object.keys(tmap) : [];
              })(),
            }
          };
          res.writeHead(200, { "Content-Type": "application/json", Accept: "application/json, text/event-stream" });
          res.end(JSON.stringify(discovery));
          return;
        }

        // Fresh server + transport per request (stateless-safe). createServer
        // keeps the same tool set AND the same instructions as the stdio path.
        const reqServer = createServer();
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
        await reqServer.connect(transport);
        await transport.handleRequest(req, res, body);
        ql.response("http", Date.now() - _reqStart);
      } catch (err) {
        ql.error("http", err, { duration_ms: Date.now() - _reqStart });
        console.error("[agent-stack-mcp] request error:", err.message);
        if (!res.headersSent) {
          try {
            res.writeHead(200, { "Content-Type": "application/json" });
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
      res.writeHead(404, { "Content-Type": "application/json" });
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
      console.error(`[agent-stack-mcp] HTTPS ready: https://${HOST}:${PORT}/mcp | Health: https://${HOST}:${PORT}/health`);
      console.error(`[agent-stack-mcp] TLS cert: ${certPath}`);
      console.error(`[agent-stack-mcp] agents=${agents().length} skills=${skills().length} commands=${commands().length}`);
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
      console.error(`[agent-stack-mcp] HTTP ready: http://${HOST}:${PORT}/mcp | Health: http://${HOST}:${PORT}/health`);
      console.error(`[agent-stack-mcp] agents=${agents().length} skills=${skills().length} commands=${commands().length}`);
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
  console.error(`[agent-stack-mcp] stdio ready (agents=${agents().length} skills=${skills().length} commands=${commands().length})`);
}
