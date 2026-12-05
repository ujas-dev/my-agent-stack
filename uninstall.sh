#!/usr/bin/env bash
# Completely remove an agent-stack native install from this WSL2/Linux user account.
#
#   bash uninstall.sh                 # locator / default ~/.agent-stack
#   bash uninstall.sh --dir PATH      # must match locator unless --force
#   bash uninstall.sh --yes           # no prompt
#   bash uninstall.sh --keep-clients  # do not edit coding-client MCP configs
#   bash uninstall.sh --purge-source  # in-place: also delete the git clone
#
# Never shuts down WSL. Never touches other projects.
set -euo pipefail

USER_HOME="${HOME}"
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REQUESTED_DIR=""
YES=false
KEEP_CLIENTS=false
PURGE_SOURCE=false
FORCE=false
VERBOSE=false
LOCATOR="$USER_HOME/.config/agent-stack/install.json"
WRAPPER="$USER_HOME/.local/bin/agent-stack"
PATH_MARK="# agent-stack command"

while [ $# -gt 0 ]; do
  case "$1" in
    --dir) REQUESTED_DIR="$2"; shift 2 ;;
    --dir=*) REQUESTED_DIR="${1#--dir=}"; shift ;;
    --yes|-y) YES=true; shift ;;
    --keep-clients) KEEP_CLIENTS=true; shift ;;
    --purge-source) PURGE_SOURCE=true; shift ;;
    --force) FORCE=true; shift ;;
    --verbose) VERBOSE=true; shift ;;
    -h|--help)
      sed -n '2,12p' "$0" | sed 's/^# \?//'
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

json_field() {
  # $1 file $2 key
  node -e "const f=require('fs');const j=JSON.parse(f.readFileSync(process.argv[1],'utf8'));const v=j[process.argv[2]];if(v==null)process.exit(2);process.stdout.write(String(v))" "$1" "$2" 2>/dev/null || true
}

too_broad() {
  case "$1" in
    /|/root|/home|"$USER_HOME"|/mnt/d|/mnt/c) return 0 ;;
    *) return 1 ;;
  esac
}

HOME_DIR=""
SOURCE=""
MODE="managed"

if [ -n "${AGENT_STACK_HOME:-}" ] && [ -z "$REQUESTED_DIR" ]; then
  REQUESTED_DIR="$AGENT_STACK_HOME"
fi

if [ -f "$LOCATOR" ]; then
  HOME_DIR="$(json_field "$LOCATOR" home)"
  SOURCE="$(json_field "$LOCATOR" source)"
  MODE="$(json_field "$LOCATOR" mode)"
  [ -n "$MODE" ] || MODE="managed"
fi

if [ -n "$REQUESTED_DIR" ]; then
  case "$REQUESTED_DIR" in
    ~) REQUESTED_DIR="$USER_HOME" ;;
    ~/*) REQUESTED_DIR="$USER_HOME/${REQUESTED_DIR#~/}" ;;
  esac
  REQUESTED_DIR="$(CDPATH= cd -- "$REQUESTED_DIR" 2>/dev/null && pwd || echo "$REQUESTED_DIR")"
  if [ -n "$HOME_DIR" ] && [ "$REQUESTED_DIR" != "$HOME_DIR" ] && [ "$FORCE" != true ]; then
    # --dir may name the chosen install root (managed) or the in-place clone
    if [ "$REQUESTED_DIR" != "$SOURCE" ]; then
      fail "--dir $REQUESTED_DIR does not match locator home $HOME_DIR (pass --force to override)"
    fi
  fi
  if [ -z "$HOME_DIR" ]; then
    if [ -f "$REQUESTED_DIR/mcp/mcp-server.js" ]; then
      MODE="in-place"
      SOURCE="$REQUESTED_DIR"
      HOME_DIR="$REQUESTED_DIR/.runtime"
    else
      MODE="managed"
      HOME_DIR="$REQUESTED_DIR"
      SOURCE="$REQUESTED_DIR/source"
    fi
  fi
fi

if [ -z "$HOME_DIR" ]; then
  if [ -d "$USER_HOME/.agent-stack" ]; then
    HOME_DIR="$USER_HOME/.agent-stack"
    SOURCE="$HOME_DIR/source"
    MODE="managed"
  else
    warn "agent-stack is not installed for $USER_HOME"
    # still scrub wrapper / PATH / locator if leftovers exist
  fi
fi

if [ -n "$HOME_DIR" ]; then
  too_broad "$HOME_DIR" && fail "refusing to delete too-broad path: $HOME_DIR"
fi

printf '\nWill remove:\n'
printf '  home:     %s\n' "${HOME_DIR:-(none)}"
printf '  source:   %s\n' "${SOURCE:-(none)}"
printf '  mode:     %s\n' "$MODE"
printf '  wrapper:  %s\n' "$WRAPPER"
printf '  locator:  %s\n' "$LOCATOR"
if [ "$MODE" = "in-place" ] && [ "$PURGE_SOURCE" != true ]; then
  printf '  (in-place clone kept; pass --purge-source to delete %s)\n' "$SOURCE"
fi
printf '\n'

if [ "$YES" != true ]; then
  if [ -t 0 ]; then
    printf "Type 'uninstall' to confirm: "
    read -r confirm
    [ "$confirm" = "uninstall" ] || fail "aborted"
  else
    fail "non-interactive uninstall requires --yes"
  fi
fi

stop_server() {
  [ -n "$HOME_DIR" ] || return 0
  local pidfile="$HOME_DIR/supervisor/server.pid"
  [ -f "$pidfile" ] || return 0
  local pid
  pid="$(tr -d '[:space:]' < "$pidfile" || true)"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    log "stopping pid $pid"
    kill -TERM "$pid" 2>/dev/null || true
    local i=0
    while [ "$i" -lt 50 ] && kill -0 "$pid" 2>/dev/null; do
      sleep 0.1
      i=$((i + 1))
    done
    kill -KILL "$pid" 2>/dev/null || true
  fi
  rm -f "$pidfile"
  ok "server stopped"
}

unregister_clients() {
  [ "$KEEP_CLIENTS" = true ] && return 0
  local src="$SOURCE"
  [ -n "$src" ] || src="$SCRIPT_DIR"
  if [ -f "${src}/mcp/install.mjs" ]; then
    AGENT_STACK_HOME="${HOME_DIR:-}" node "$src/mcp/install.mjs" --uninstall || warn "client unregister failed"
  elif [ -f "$SCRIPT_DIR/mcp/install.mjs" ]; then
    node "$SCRIPT_DIR/mcp/install.mjs" --uninstall || warn "client unregister failed"
  else
    warn "mcp/install.mjs not found; client configs left in place"
  fi
}

strip_path_block() {
  local rc="$1"
  [ -f "$rc" ] || return 0
  local tmp
  tmp="$(mktemp)"
  # Drop the marker line and the immediately following PATH line.
  awk -v mark="$PATH_MARK" '
    $0 == mark { skip=1; next }
    skip==1 { skip=0; next }
    { print }
  ' "$rc" > "$tmp"
  mv "$tmp" "$rc"
}

stop_server
unregister_clients

rm -f "$WRAPPER"
ok "removed wrapper"

for rc in \
  "$USER_HOME/.bashrc" \
  "$USER_HOME/.profile" \
  "$USER_HOME/.bash_profile" \
  "$USER_HOME/.zshrc" \
  "$USER_HOME/.zprofile" \
  "$USER_HOME/.config/fish/config.fish"
do
  strip_path_block "$rc"
done
ok "removed PATH snippets"

if [ -n "$HOME_DIR" ] && [ -d "$HOME_DIR" ]; then
  if [ "$MODE" = "in-place" ]; then
    rm -rf "$HOME_DIR"
    ok "removed runtime $HOME_DIR"
    if [ "$PURGE_SOURCE" = true ] && [ -n "$SOURCE" ]; then
      too_broad "$SOURCE" && fail "refusing to purge source $SOURCE"
      rm -rf "$SOURCE"
      ok "purged in-place source $SOURCE"
    fi
  else
    # Managed clone: delete the whole chosen tree (home contains source/).
    local_root="$HOME_DIR"
    # If user chose ~/.agent-stack, HOME_DIR is that folder.
    rm -rf "$local_root"
    ok "removed $local_root"
  fi
fi

rm -f "$LOCATOR"
if [ -d "$USER_HOME/.config/agent-stack" ] && [ -z "$(ls -A "$USER_HOME/.config/agent-stack" 2>/dev/null || true)" ]; then
  rmdir "$USER_HOME/.config/agent-stack" 2>/dev/null || true
fi
ok "removed locator"
ok "agent-stack uninstalled"
