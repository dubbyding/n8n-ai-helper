# n8n Agentic Workspace Instructions

This workspace builds, validates, deploys, and debugs **n8n** workflows (including AI Agentic workflows) using **n8n-mcp** and local versioned workflow JSON files in `workflows/`.

## Non-Negotiable Secret Policy

1. **NEVER read, edit, inspect, grep, cat, or reference `.env` or `.env.*`** (except `.env.example`).
   - OpenCode `policies` and `permissions` hard-deny access to `.env`. Never attempt to bypass them.
2. **NEVER dump environment variables** (`env`, `printenv`, `set`, or scripts that print `process.env`).
3. **NEVER modify `scripts/load-env.mjs`, `scripts/run-n8n-mcp.mjs`, or `scripts/n8n.mjs` to print or expose secret values.**
4. Always interact with n8n through:
   - The `n8n` MCP server (`tools.n8n.*` in Code Mode) — loads `.env` directly inside the MCP child process.
   - The CLI helper `npm run n8n:*` (`scripts/n8n.mjs`) — loads `.env` internally and redacts all `.env` values from output.
5. If credentials are missing or updated in `.env`, ask the user to edit `.env` themselves and run `/reload` (or reconnect `n8n` in `/mcps`).

## Workspace Structure

- `.env` — User-managed local secrets (blocked from AI access).
- `.env.example` — Documented template of supported environment variables (safe to read).
- `opencode.jsonc` — OpenCode V2 project config (hard `.env` deny policies + local `n8n` MCP server).
- `docker-compose.yml` — Optional local n8n instance (`npm run n8n:start` / `npm run n8n:stop`).
- `scripts/n8n.mjs` — Secret-safe n8n REST API CLI (`health`, `list`, `pull`, `push`, `activate`, `deactivate`, `executions`, `webhook`).
- `scripts/run-n8n-mcp.sh` / `scripts/run-n8n-mcp.mjs` — Launches local `n8n-mcp` with `.env` loaded privately.
- `workflows/` — Source-controlled n8n workflow JSON files (`.manifest.json` maps local files to remote n8n workflow IDs).
- `.opencode/agents/` — Multi-agent workflow specialists (`n8n-orchestrator`, `n8n-architect`, `n8n-builder`, `n8n-qa`).
- `.opencode/commands/` — Slash commands (`/n8n-build`, `/n8n-agentic`, `/n8n-debug`, `/n8n-sync`, `/n8n-health`).

## Agentic Workflow Pipeline

When creating or modifying n8n automations, follow this structured pipeline:

1. **Health & Discovery**
   - Check `n8n_health_check` (MCP) or `npm run n8n:health` (CLI).
   - Search templates first (`search_templates`) and real node schemas (`search_nodes`, `get_node`) before inventing node parameters.
2. **Architecture**
   - For multi-node or AI workflows, outline triggers, nodes, exact `type` / `typeVersion`, credentials required, branching, and error handling (or delegate to `n8n-architect`).
3. **Build**
   - Explicitly configure all parameters that control node behavior—never rely on implicit defaults.
   - Prefer native n8n nodes over `Code` nodes unless custom transformation is genuinely required.
   - Save every workflow cleanly in `workflows/<slug>.json`.
4. **Multi-Level Validation (Before Deployment)**
   - Run `validate_node({ nodeType, config, mode: 'minimal' })` → `validate_node({ nodeType, config, mode: 'full', profile: 'runtime' })` → `validate_workflow(workflow)`.
   - Fix every error before pushing to n8n.
5. **Deploy & Post-Validate**
   - Create/update via `n8n_create_workflow` / `n8n_update_partial_workflow` (batching multiple operations in one call) or `npm run n8n:push workflows/<file>.json`.
   - Run `n8n_validate_workflow({ id })` and `n8n_autofix_workflow({ id })` if needed.
   - Note: Never edit the same workflow in the n8n UI concurrently with MCP updates.
6. **Test & Iterate**
   - Trigger test runs with `n8n_test_workflow` or `npm run n8n:webhook <path> '<json>'`.
   - Inspect failures with `n8n_executions({ action: 'get', id, mode: 'error' })` and fix until green.

## Critical n8n-mcp Gotchas

- **`addConnection` requires 4 separate string fields**: `source`, `target`, `sourcePort`, `targetPort`.
- **IF node routing**: Always specify `branch: "true"` or `branch: "false"` when connecting outputs of an IF node.
- **AI / LangChain nodes**: Use `@n8n/n8n-nodes-langchain.*` prefixes and AI port types (`ai_languageModel`, `ai_memory`, `ai_tool`, `ai_outputParser`) connecting sub-nodes *into* the AI Agent node.
- **Template attribution**: When basing a workflow on an n8n.io template, credit the author name, username, and template URL.
