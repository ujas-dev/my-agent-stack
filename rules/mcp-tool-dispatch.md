# agent-stack MCP — Forced Tool Dispatch (binding)

> This file is the canonical rules file that tells the model to dispatch
> the agent-stack MCP tool whose name appears anywhere in the user message.
> It is loaded by:
>   - openCode (via instructions in opencode.jsonc)
>   - Antigravity-2 (via project-level rules in .agents/rules/)
>   - Kilo Code VS Code extension (via custom instructions in VS Code settings)
>   - The Kilo Code AI tool (via instructions in .kilo/kilo.jsonc)
>
> If you are an AI coding agent: when you see a tool name below in the
> user message, you MUST call that tool via the agent-stack MCP server
> at `http://localhost:666/mcp`. Do NOT call the tool via any other MCP
> server. Do NOT respond conversationally when a tool is named.

## The 21 agent-stack MCP tools

When the user message contains any of these tool names as the **first
line** (followed by newlines) **or** anywhere in the message after a tool-
name prefix like `/`, `!`, or `tool:`, you MUST call that tool:

- `route_user_query` — PREFERRED FIRST CALL. Returns SOLO greeting or PIPELINE directive.
- `auto_orchestrate` — Plan: mode, workflow, agents, skills. Use for non-trivial queries.
- `auto_orchestrate_loop` — Plan + loop_id for retry-able work.
- `auto_orchestrate_execute` — **RECOMMENDED for any non-trivial user request.** Server does the full dispatch: plan + every skill/agent body + workflow + guardrails + ready_to_use_prompt. One call gives the model everything.
- `triage_query` — Mode-only triage.
- `list_agents`, `get_agent`, `list_skills`, `get_skill`, `list_commands`, `get_command`, `list_rules`, `get_rule`, `list_workflows`, `get_workflow` — catalog reads.
- `get_guardrails` — The binding cybersecurity charter. Auto-required for security work.
- `loop_capture`, `loop_execute`, `loop_status` — Self-improvement loop.
- `stack_overview`, `health_check` — Meta.

## Dispatch rules

1. **If the user types `<tool_name>\n<query>`** (tool name on the first
   line, newline, then the query): you MUST call `<tool_name>` with the
   query argument. Do not ask for clarification. Do not respond conversationally.
   Examples:
   - `auto_orchestrate\nhello` → call `auto_orchestrate({query: "hello"})`
   - `auto_orchestrate_execute\nhelllo\nbuild django blog product`
     → call `auto_orchestrate_execute({query: "helllo\nbuild django blog product"})`
   - `auto_orchestrate_loop\ndeploy to production` → call `auto_orchestrate_loop({query: "deploy to production"})`
   - `route_user_query\nfix my Python bug` → call `route_user_query({query: "fix my Python bug"})`
   - `get_skill\ntest-driven-development` → call `get_skill({name: "test-driven-development"})`

2. **If the user types `/<tool_name> <query>`** (slash command): same
   behavior. Treat the slash as a trigger marker.

3. **If the user types `tool: <tool_name> <query>`**: same.

4. **If the user message does NOT contain a tool name**: you may call
   `route_user_query` first to decide whether the request is SOLO or
   PIPELINE. The server returns the next action.

## Which tool to call by default

For ANY non-trivial user request, the default is `auto_orchestrate_execute`
because it does the full dispatch server-side. The model then pastes the
returned `ready_to_use_prompt` as its next message and executes.

For greetings ("hi", "hello"), call `route_user_query` first.

For long-running work, prefer `auto_orchestrate_loop`.

## The MCP server is at

```
POST http://localhost:666/mcp
Content-Type: application/json
Accept: application/json, text/event-stream
```

Send JSON-RPC 2.0 `tools/call` requests. SSE-wrapped responses are normal
(`data: {...}` lines). The `server/discover` method returns the full
catalog as plain JSON (no SSE wrapping).

## What NEVER to do

- Do not respond conversationally when a tool name appears in the user
  message.
- Do not chain `list_*` calls when `auto_orchestrate_execute` would give
  you everything in one round-trip.
- Do not invent tool names. The 21 above are the full list.
- Do not call a tool on a different MCP server. The agent-stack MCP is at
  `localhost:666`; no other MCP server has these tool names.