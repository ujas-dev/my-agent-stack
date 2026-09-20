#!/usr/bin/env bash
# Start the agent-stack MCP toolkit on HTTP in Docker with resource isolation.
#
# Usage:
#   bash mcp/docker/start-http.sh                  # default port 666
#   PORT=8080 bash mcp/docker/start-http.sh        # custom host port
#   CPUS=2.0 MEMORY=1G bash mcp/docker/start-http.sh

set -euo pipefail

PORT="${PORT:-666}"
CPUS="${CPUS:-1.0}"
MEMORY="${MEMORY:-512m}"
PIDS_LIMIT="${PIDS_LIMIT:-64}"
IMAGE="${IMAGE:-agent-stack-mcp:1.1.1}"
NAME="${NAME:-agent-stack-mcp}"

# 1. Build the image if not present
if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  echo "[start-http] building image $IMAGE ..."
  docker build -f mcp/docker/Dockerfile -t "$IMAGE" .
fi

# 2. Stop + remove any prior container with the same name
if docker container inspect "$NAME" >/dev/null 2>&1; then
  echo "[start-http] removing existing container $NAME"
  docker rm -f "$NAME" >/dev/null
fi

# 3. Start with resource isolation
echo "[start-http] starting $NAME on http://localhost:$PORT"
exec docker run --rm -it \
  --name "$NAME" \
  --publish "$PORT:666" \
  --cpus="$CPUS" \
  --memory="$MEMORY" \
  --memory-swap="$MEMORY" \
  --pids-limit="$PIDS_LIMIT" \
  --read-only \
  --tmpfs /tmp:size=64m,mode=1777 \
  --tmpfs /home/agentstack:size=32m,mode=0755 \
  --security-opt no-new-privileges:true \
  --init \
  --user agentstack \
  --env TRANSPORT=http \
  --env HOST=0.0.0.0 \
  --env PORT=666 \
  --env NODE_OPTIONS=--max-old-space-size=384 \
  --label service=agent-stack-mcp \
  --health-cmd "curl -fsS http://127.0.0.1:666/health || exit 1" \
  --health-interval 30s \
  --health-timeout 5s \
  --health-retries 3 \
  --health-start-period 10s \
  "$IMAGE"