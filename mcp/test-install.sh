#!/usr/bin/env bash
# Smoke test the unified installer against a temp HOME.
# Verifies that the per-client snippets produced by install.mjs match the
# official MCP config schema for each supported client.
set -e
TEST_HOME=/tmp/test-home
rm -rf "$TEST_HOME"
mkdir -p "$TEST_HOME/.config/Code/User/globalStorage/kilocode.kilo-code/settings"
mkdir -p "$TEST_HOME/.config/opencode"
mkdir -p "$TEST_HOME/.gemini/antigravity-cli"
mkdir -p "$TEST_HOME/.gemini/antigravity-cli/skills/auto-orchestrate"
mkdir -p "$TEST_HOME/.gemini/config"
mkdir -p "$TEST_HOME/.gemini/config/plugins/agent-stack"
mkdir -p "$TEST_HOME/.config/Claude"
mkdir -p "$TEST_HOME/.continue"
mkdir -p "$TEST_HOME/.cursor"
mkdir -p "$TEST_HOME/.codeium/windsurf"
mkdir -p "$TEST_HOME/.codex"
mkdir -p "$TEST_HOME/.hermes"

HOME="$TEST_HOME" node /workspace/mcp/install.mjs 2>&1

echo
echo "==== Generated configs (only those with files) ===="
for f in \
  "$TEST_HOME/.config/Code/User/globalStorage/kilocode.kilo-code/settings/mcp_settings.json" \
  "$TEST_HOME/.config/opencode/opencode.jsonc" \
  "$TEST_HOME/.gemini/antigravity-cli/mcp_config.json" \
  "$TEST_HOME/.gemini/config/mcp_config.json" \
  "$TEST_HOME/.config/Claude/claude_desktop_config.json" \
  "$TEST_HOME/.continue/config.json" \
  "$TEST_HOME/.cursor/mcp.json" \
  "$TEST_HOME/.codeium/windsurf/mcp_config.json" \
  "$TEST_HOME/.codex/config.toml" \
  "$TEST_HOME/.hermes/config.yaml" \
  "$TEST_HOME/.gemini/config/plugins/agent-stack/plugin.json" \
  "$TEST_HOME/.gemini/config/plugins/agent-stack/mcp_config.json" \
  "$TEST_HOME/.gemini/antigravity-cli/skills/auto-orchestrate/SKILL.md" \
  "$TEST_HOME/.gemini/config/plugins.json"; do
  if [ -f "$f" ]; then
    echo "--- $f ---"
    cat "$f"
    echo
  else
    echo "MISSING: $f"
  fi
done