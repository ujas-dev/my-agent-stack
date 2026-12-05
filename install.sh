#!/usr/bin/env bash
# agent-stack native installer (no Docker).
#
#   bash install.sh                         # prompt for dir, default ~/.agent-stack
#   bash install.sh --dir /opt/agent-stack  # custom location
#   bash install.sh --non-interactive       # default dir, no prompts
#   bash install.sh --manifest              # print stages as JSON
#   bash install.sh --stage NAME
#
# Does not uninstall. Use uninstall.sh for complete removal.
set -euo pipefail

REPO_URL="${AGENT_STACK_REPO_URL:-https://github.com/ujas-dev/my-agent-stack.git}"
BRANCH="${AGENT_STACK_BRANCH:-main}"
USER_HOME="${HOME}"
DEFAULT_HOME="${USER_HOME}/.agent-stack"
REQUESTED_DIR=""
PORT="${PORT:-666}"
HOST="${HOST:-127.0.0.1}"
CHANNEL="${AGENT_STACK_CHANNEL:-stable}"
NON_INTERACTIVE=false
SKIP_CLIENTS=false
VERBOSE=false
WANT_MANIFEST=false
JSON=false
STAGE=""
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"

while [ $# -gt 0 ]; do
  case "$1" in
    --dir)
      [ $# -ge 2 ] || { echo "--dir needs a path" >&2; exit 2; }
      REQUESTED_DIR="$2"; shift 2 ;;
    --dir=*) REQUESTED_DIR="${1#--dir=}"; shift ;;
    --port)
      [ $# -ge 2 ] || { echo "--port needs a value" >&2; exit 2; }
      PORT="$2"; shift 2 ;;
    --host)
      [ $# -ge 2 ] || { echo "--host needs a value" >&2; exit 2; }
      HOST="$2"; shift 2 ;;
    --channel)
      [ $# -ge 2 ] || { echo "--channel needs a value" >&2; exit 2; }
      CHANNEL="$2"; shift 2 ;;
    --non-interactive|-y) NON_INTERACTIVE=true; shift ;;
    --skip-clients) SKIP_CLIENTS=true; shift ;;
    --verbose) VERBOSE=true; shift ;;
    --manifest) WANT_MANIFEST=true; shift ;;
    --json) JSON=true; shift ;;
    --stage)
      [ $# -ge 2 ] || { echo "--stage needs a name" >&2; exit 2; }
      STAGE="$2"; shift 2 ;;
    -h|--help)
      sed -n '2,14p' "$0" | sed 's/^# \?//'
      exit 0 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  C_RED=$'\033[0;31m' C_GREEN=$'\033[0;32m' C_YELLOW=$'\033[0;33m' C_CYAN=$'\033[0;36m' C_NC=$'\033[0m'
else
  C_RED="" C_GREEN="" C_YELLOW="" C_CYAN="" C_NC=""
fi
log() { printf '%s→%s %s\n' "$C_CYAN" "$C_NC" "$1"; }
ok() { printf '%s✓%s %s\n' "$C_GREEN" "$C_NC" "$1"; }
warn() { printf '%s⚠%s %s\n' "$C_YELLOW" "$C_NC" "$1"; }
fail() { printf '%s✗%s %s\n' "$C_RED" "$C_NC" "$1" >&2; exit 1; }

stage_names() { printf '%s\n' prerequisites directory repository dependencies config command clients complete; }

emit_manifest() {
  printf '%s\n' '{"protocol_version":1,"stages":[{"name":"prerequisites","title":"Check git, curl, Node.js >= 18"},{"name":"directory","title":"Choose install location"},{"name":"repository","title":"Clone or reuse source tree"},{"name":"dependencies","title":"npm ci --omit=dev"},{"name":"config","title":"Write runtime dirs and .env"},{"name":"command","title":"Publish agent-stack on PATH"},{"name":"clients","title":"Register MCP clients"},{"name":"complete","title":"Write locator"}]}'
}

node_major() {
  node -p "parseInt(process.versions.node,10)" 2>/dev/null || echo 0
}

is_inplace() {
  [ -f "$1/mcp/mcp-server.js" ]
}

too_broad() {
  case "$1" in
    /|/root|/home|"$USER_HOME"|/mnt/d|/mnt/c) return 0 ;;
    *) return 1 ;;
  esac
}

prompt_dir() {
  if [ -n "$REQUESTED_DIR" ]; then
    CHOSEN="$REQUESTED_DIR"
    return
  fi
  if [ "$NON_INTERACTIVE" = true ] || ! [ -t 0 ]; then
    CHOSEN="$DEFAULT_HOME"
    return
  fi
  printf "Install directory [%s]: " "$DEFAULT_HOME" >/dev/tty
  if ! IFS= read -r answer </dev/tty; then
    CHOSEN="$DEFAULT_HOME"
    return
  fi
  if [ -z "${answer// }" ]; then
    CHOSEN="$DEFAULT_HOME"
  else
    CHOSEN="$answer"
  fi
}

resolve_layout() {
  local raw="$1"
  case "$raw" in
    ~) raw="$USER_HOME" ;;
    ~/*) raw="$USER_HOME/${raw#~/}" ;;
  esac
  CHOSEN="$(mkdir -p "$raw" && CDPATH= cd -- "$raw" && pwd)"
  too_broad "$CHOSEN" && fail "refusing install home that is too broad: $CHOSEN"
  if is_inplace "$CHOSEN"; then
    MODE="in-place"
    SOURCE="$CHOSEN"
    HOME_DIR="$CHOSEN/.runtime"
  else
    MODE="managed"
    HOME_DIR="$CHOSEN"
    SOURCE="$CHOSEN/source"
  fi
}

stage_prerequisites() {
  command -v git >/dev/null || fail "git is required"
  command -v curl >/dev/null || fail "curl is required"
  command -v node >/dev/null || fail "Node.js >= 18 is required"
  command -v npm >/dev/null || fail "npm is required (ships with Node.js)"
  local major
  major="$(node_major)"
  [ "$major" -ge 18 ] || fail "Node.js >= 18 required (found $(node -v 2>/dev/null || echo none))"
  ok "prerequisites (git, curl, node $(node -v))"
}

stage_directory() {
  prompt_dir
  resolve_layout "$CHOSEN"
  mkdir -p "$HOME_DIR" "$SOURCE"
  ok "install home $HOME_DIR ($MODE); source $SOURCE"
}

stage_repository() {
  if is_inplace "$SOURCE"; then
    ok "using existing source at $SOURCE"
    return
  fi
  if [ -d "$SOURCE/.git" ]; then
    log "updating $SOURCE"
    git -C "$SOURCE" fetch origin
    git -C "$SOURCE" merge --ff-only "origin/$BRANCH" || git -C "$SOURCE" merge --ff-only origin/main || warn "could not fast-forward; leaving checkout as-is"
    ok "source updated"
    return
  fi
  if [ -e "$SOURCE" ] && [ -n "$(ls -A "$SOURCE" 2>/dev/null || true)" ]; then
    fail "$SOURCE exists and is not an agent-stack git checkout"
  fi
  mkdir -p "$(dirname "$SOURCE")"
  log "cloning $REPO_URL ($BRANCH) → $SOURCE"
  git clone --branch "$BRANCH" --depth 1 "$REPO_URL" "$SOURCE" || git clone --depth 1 "$REPO_URL" "$SOURCE"
  ok "cloned"
}

stage_dependencies() {
  [ -f "$SOURCE/package-lock.json" ] || fail "package-lock.json missing in $SOURCE"
  log "npm ci --omit=dev in $SOURCE"
  (cd "$SOURCE" && npm ci --omit=dev --no-audit --no-fund)
  ok "dependencies installed"
}

stage_config() {
  mkdir -p "$HOME_DIR/logs" "$HOME_DIR/supervisor" "$HOME_DIR/protocol"
  cat > "$HOME_DIR/.env" <<EOF
PORT=$PORT
TRANSPORT=http
HOST=$HOST
LOG_DIR=$HOME_DIR/logs
LOG_RETENTION_DAYS=7
NODE_OPTIONS=--max-old-space-size=384
AGENT_STACK_PROTOCOL_DIR=$HOME_DIR/protocol
EOF
  chmod 600 "$HOME_DIR/.env"
  cp "$SCRIPT_DIR/uninstall.sh" "$HOME_DIR/uninstall.sh" 2>/dev/null || cp "$SOURCE/uninstall.sh" "$HOME_DIR/uninstall.sh"
  chmod +x "$HOME_DIR/uninstall.sh" 2>/dev/null || true
  ok "runtime config in $HOME_DIR"
}

PATH_MARK="# agent-stack command"
PATH_LINE='case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *) export PATH="$HOME/.local/bin:$PATH" ;; esac'

append_path_once() {
  local rc="$1"
  mkdir -p "$(dirname "$rc")"
  if [ -f "$rc" ] && grep -F "$PATH_MARK" "$rc" >/dev/null 2>&1; then
    return 0
  fi
  printf '\n%s\n%s\n' "$PATH_MARK" "$PATH_LINE" >> "$rc"
}

stage_command() {
  local dest="${USER_HOME}/.local/bin/agent-stack"
  mkdir -p "$(dirname "$dest")"
  cat > "$dest" <<EOF
#!/usr/bin/env bash
set -euo pipefail
export AGENT_STACK_HOME="$HOME_DIR"
export AGENT_STACK_SOURCE="$SOURCE"
exec node "$SOURCE/mcp/cli.mjs" "\$@"
EOF
  chmod +x "$dest"
  case "${SHELL##*/}" in
    zsh)
      append_path_once "$USER_HOME/.zshrc"
      append_path_once "$USER_HOME/.zprofile"
      ;;
    fish)
      if [ -f "$USER_HOME/.config/fish/config.fish" ] && grep -F "$PATH_MARK" "$USER_HOME/.config/fish/config.fish" >/dev/null 2>&1; then
        :
      else
        mkdir -p "$USER_HOME/.config/fish"
        printf '\n%s\nfish_add_path "$HOME/.local/bin"\n' "$PATH_MARK" >> "$USER_HOME/.config/fish/config.fish"
      fi
      ;;
    *)
      append_path_once "$USER_HOME/.bashrc"
      append_path_once "$USER_HOME/.profile"
      [ -f "$USER_HOME/.bash_profile" ] && append_path_once "$USER_HOME/.bash_profile"
      ;;
  esac
  ok "command published at $dest"
}

stage_clients() {
  if [ "$SKIP_CLIENTS" = true ]; then
    warn "skipping client registration"
    return
  fi
  AGENT_STACK_HOME="$HOME_DIR" AGENT_STACK_SOURCE="$SOURCE" node "$SOURCE/mcp/install.mjs" || warn "client registration failed (server may not be running yet)"
}

stage_complete() {
  local version
  version="$(node -p "require('$SOURCE/package.json').version" 2>/dev/null || echo "0.0.0")"
  mkdir -p "$USER_HOME/.config/agent-stack"
  cat > "$USER_HOME/.config/agent-stack/install.json" <<EOF
{
  "schemaVersion": 1,
  "home": "$HOME_DIR",
  "source": "$SOURCE",
  "wrapper": "$USER_HOME/.local/bin/agent-stack",
  "version": "$version",
  "channel": "$CHANNEL",
  "installed_at": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "port": $PORT,
  "transport": "http",
  "host": "$HOST",
  "mode": "$MODE"
}
EOF
  ok "agent-stack $version installed"
  log "Next:  agent-stack start"
  log "Then:  agent-stack doctor"
  log "Remove with:  bash $HOME_DIR/uninstall.sh"
}

run_stage() {
  case "$1" in
    prerequisites) stage_prerequisites ;;
    directory) stage_directory ;;
    repository) stage_repository ;;
    dependencies) stage_dependencies ;;
    config) stage_config ;;
    command) stage_command ;;
    clients) stage_clients ;;
    complete) stage_complete ;;
    *) fail "unknown stage: $1" ;;
  esac
}

if [ "$WANT_MANIFEST" = true ]; then
  emit_manifest
  exit 0
fi

if [ -n "$STAGE" ]; then
  if [ "$STAGE" != "prerequisites" ] && [ "$STAGE" != "directory" ]; then
    prompt_dir
    resolve_layout "$CHOSEN"
  fi
  run_stage "$STAGE"
  exit 0
fi

printf '\n  agent-stack installer (native Node.js, no Docker)\n\n'
for s in $(stage_names); do
  run_stage "$s"
done
