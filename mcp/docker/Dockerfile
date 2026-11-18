# agent-stack MCP toolkit - HTTP-enabled, non-root, resource-isolated
FROM node:20-slim

LABEL org.opencontainers.image.title="agent-stack-mcp" \
      org.opencontainers.image.description="agent-stack MCP server (stdio + HTTP) with 94 agents, 463 skills, 145 commands" \
      org.opencontainers.image.source="https://github.com/ujas-dev/my-agent-stack"

# OS deps: curl for healthcheck, tini for PID 1
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl tini \
 && rm -rf /var/lib/apt/lists/*

# Non-root user for runtime isolation
RUN groupadd --system agentstack \
 && useradd --system --gid agentstack --home /home/agentstack --shell /bin/bash agentstack \
 && mkdir -p /home/agentstack /workspace /var/log/agent-stack \
 && chown -R agentstack:agentstack /home/agentstack /workspace /var/log/agent-stack

WORKDIR /workspace

# Install npm deps first (better layer caching). package-lock.json is copied
# too so every build resolves byte-identical dependency versions.
COPY --chown=agentstack:agentstack package.json package-lock.json ./
USER agentstack
RUN npm ci --omit=dev --no-audit --no-fund 2>&1 | tail -3

# Copy source
COPY --chown=agentstack:agentstack mcp ./mcp
COPY --chown=agentstack:agentstack agents ./agents
COPY --chown=agentstack:agentstack skills ./skills
COPY --chown=agentstack:agentstack commands ./commands
COPY --chown=agentstack:agentstack rules ./rules
COPY --chown=agentstack:agentstack guardrails ./guardrails
COPY --chown=agentstack:agentstack workflows ./workflows
COPY --chown=agentstack:agentstack scripts ./scripts
COPY --chown=agentstack:agentstack benchmarks ./benchmarks
COPY --chown=agentstack:agentstack docs ./docs
COPY --chown=agentstack:agentstack README.md LICENSE SECURITY.md CONTRIBUTING.md CODE_OF_CONDUCT.md PROVENANCE.md THIRD_PARTY_NOTICES.md RELEASE_CHECKLIST.md stack.json ./

# Persistent log directory (7-day retention enforced by query-logger.js)
VOLUME ["/var/log/agent-stack"]

# Default to HTTP, port 666
ENV TRANSPORT=http \
    HOST=0.0.0.0 \
    PORT=666 \
    NODE_OPTIONS=--max-old-space-size=384 \
    LOG_RETENTION_DAYS=7

EXPOSE 666
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:666/health || exit 1

# tini = proper signal forwarding + zombie reaping
ENTRYPOINT ["/usr/bin/tini", "-s", "--"]
CMD ["node", "mcp/mcp-server.js"]
