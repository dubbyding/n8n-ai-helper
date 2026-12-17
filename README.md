# n8n Agentic Workspace

A reusable, secret-safe template for designing, validating, deploying, and debugging **n8n** workflows (including AI Agentic workflows) using **n8n-mcp**, multi-agent specialists, and a secret-redacting n8n REST CLI.

---

## Requirements

- **Node.js 18+** (ESM and native `fetch`; Node 20+ recommended) and **npm**
- **An n8n instance** — any of:
  - n8n Cloud (`https://<workspace>.app.n8n.cloud`)
  - Self-hosted n8n (`https://n8n.yourdomain.com`)
  - Local n8n via **Docker & Docker Compose** (optional `docker-compose.yml` included)
- **n8n Public API Key** — generated in the n8n UI under **Settings → n8n API**
- **Optional:**
  - **n8n Instance-Level MCP Token** (n8n 2.12+, configured in **Settings → Instance-level MCP**)
  - **Cloudflare Access Service Token** (`CF-Access-Client-Id` / `CF-Access-Client-Secret`) if your n8n instance sits behind Cloudflare Zero Trust
  - **OpenCode** (or another MCP-compatible AI client) to run the multi-agent pipeline and slash commands

---

## Quick Setup

1. **Install dependencies**

   ```sh
   npm install
   ```

2. **Configure `.env`**

   Copy `.env.example` to `.env` and fill in your n8n connection details:

   ```sh
   cp .env.example .env
   ```

   At minimum, set:

   ```dotenv
   N8N_API_URL=http://localhost:5678
   N8N_API_KEY=<your-n8n-public-api-key>
   ```

   > **Note:** AI agents are blocked from reading or editing `.env`. Edit `.env` yourself in your terminal or editor, then run `/reload` (or reconnect `n8n` in `/mcps`) if your MCP client is already open.

3. **Optional: Start local n8n with Docker**

   ```sh
   npm run n8n:start
   ```

   This starts n8n at `http://localhost:5678` and persists state in `./n8n-data`. Set `N8N_ENCRYPTION_KEY` in `.env` before creating credentials so they remain decryptable across restarts.

4. **Optional: Configure an external HTTP MCP client**

   OpenCode launches the local `n8n` stdio MCP server automatically via `opencode.jsonc` (`scripts/run-n8n-mcp.sh`). If you connect another client to an HTTP MCP endpoint, copy `.mcp.example.json` to `.mcp.json` (gitignored) and populate `url` and `headers.Authorization`.

5. **Verify connectivity**

   ```sh
   npm run n8n:health
   ```

   In OpenCode, you can also run `/n8n-health` to check both the REST API and the `n8n-mcp` server.

6. **Optional: Smoke-test with the starter workflow**

   Push the included AI Agent starter workflow ([workflows/agentic-assistant.json](workflows/agentic-assistant.json)):

   ```sh
   npm run n8n:push workflows/agentic-assistant.json
   ```

   Open it in the n8n UI, attach your LLM credential to the **OpenAI Chat Model** node (or swap in another model provider), activate the workflow, and test its webhook:

   ```sh
   npm run n8n:webhook -- agent-assistant '{"sessionId":"demo-1","message":"What is 42 * 1337?"}'
   ```

---

## How the Agentic Flow Works

When building or updating automations, the workspace follows a staged pipeline coordinated by `n8n-orchestrator`:

```text
project-document/ specs
        │
        ▼
1. Health & Discovery ──► n8n_health_check / npm run n8n:health
        │                 search_templates → search_nodes → get_node
        ▼
2. Architecture       ──► n8n-architect (read-only blueprint: triggers,
        │                 node types/versions, ports, credentials, test plan)
        ▼
3. Build & Validate   ──► n8n-builder → workflows/<slug>.json
        │                 validate_node (minimal → full/runtime) → validate_workflow
        ▼
4. Deploy & Sync      ──► n8n_create_workflow / n8n_update_partial_workflow / npm run n8n:push
        │                 n8n_validate_workflow → n8n_autofix_workflow (if needed)
        ▼
5. QA & Fix Loop      ──► n8n-qa → n8n_test_workflow / npm run n8n:webhook
        │                 n8n_executions (mode: "error")
        └─► up to 3 fix iterations back to n8n-builder until passing
```

### Offline Mode

If no n8n API key is configured yet, the pipeline still researches real node schemas, builds the workflow JSON in `workflows/<slug>.json`, runs local `validate_node` and `validate_workflow` checks, and outputs the single `npm run n8n:push` command to deploy once `.env` is ready.

### Specialist Agents (`.opencode/agents/`)

| Agent | Role | Permissions / Constraints |
|---|---|---|
| `n8n-orchestrator` | End-to-end coordinator across discovery, architecture, build, deploy, and QA fix loops | Delegates only to `n8n-architect`, `n8n-builder`, `n8n-qa`, and `explore` |
| `n8n-architect` | Researches templates and exact node schemas via `n8n-mcp` and returns a build blueprint | Read-only (file edits and shell denied) |
| `n8n-builder` | Authors `workflows/<slug>.json`, validates nodes/workflows, and deploys updates | Explicit node parameters; prefers native n8n nodes over `Code` nodes |
| `n8n-qa` | Runs static + live validation, tests webhooks, and performs execution error forensics | Read-only (file edits denied); avoids destructive production side effects |

### Slash Commands (`.opencode/commands/`)

| Command | Purpose |
|---|---|
| `/n8n-build <goal>` | Design, build, validate, deploy, and QA-test a standard n8n workflow |
| `/n8n-agentic <goal>` | Build an AI Agentic workflow (`@n8n/n8n-nodes-langchain.*` agent, model, memory, tools, guardrails) |
| `/n8n-debug <workflow>` | Inspect failed executions, isolate root cause, patch local + remote workflow, and re-verify |
| `/n8n-sync` | Pull remote workflows into `workflows/` (`npm run n8n:pull`) and summarize active status and triggers |
| `/n8n-health` | Verify `.env` readiness (booleans only), n8n REST API reachability, and `n8n-mcp` status |

---

## Secret-Safe Architecture

1. **Hard-denied `.env` access (`opencode.jsonc`)**
   - Policies and permissions explicitly deny `read` and `edit` on `.env` and `.env.*` (only `.env.example` is readable/editable) and block shell commands (`env`, `printenv`, `set`, `*.env*`) that could dump environment variables.
2. **In-process loading & output redaction (`scripts/load-env.mjs`)**
   - `scripts/n8n.mjs` and `scripts/run-n8n-mcp.mjs` load `.env` directly inside the Node child process.
   - All CLI output and error messages pass through `redact()`, replacing loaded `.env` values and any `KEY`/`TOKEN`/`SECRET`/`PASSWORD`/`AUTH`/`API_URL` values with `[REDACTED]`.
3. **n8n UI credential isolation**
   - Third-party service credentials (OAuth2, API keys, database passwords, mail accounts) live only in the n8n instance's credential store and are linked in the n8n UI.
4. **Template hygiene (`.gitignore`)**
   - Secrets (`.env`, `.mcp.json`), local n8n data (`n8n-data/`), client specs (`project-document/*` except `README.md`), custom project builders/tests (`projects/`), synced/generated workflows (`workflows/*` except `README.md` and `agentic-assistant.json`), `SUMMARY.md`, and spreadsheets stay local and out of git.

---

## CLI Reference (`npm run n8n:*`)

| Command | Description |
|---|---|
| `npm run n8n:start` | Start local n8n container in detached mode (`docker compose up -d`) |
| `npm run n8n:stop` | Stop local n8n container (`docker compose down`) |
| `npm run n8n:logs` | Follow local n8n container logs |
| `npm run n8n:health` | Check `.env` configuration flags and n8n Public API connectivity |
| `npm run n8n:list` | List up to 100 workflows on the n8n instance (`id`, `name`, `active`, `updatedAt`, `nodeCount`) |
| `npm run n8n:pull -- [id\|all]` | Download one or all workflows into `workflows/<slug>--<id>.json` and update `workflows/.manifest.json` |
| `npm run n8n:push -- <file.json> [id]` | Create or update a workflow in n8n from local JSON and update `workflows/.manifest.json` |
| `npm run n8n:activate -- <id>` | Activate (publish) a workflow by ID |
| `npm run n8n:deactivate -- <id>` | Deactivate a workflow by ID |
| `npm run n8n:executions -- [workflowId]` | List the 20 most recent executions (optionally filtered by workflow ID) |
| `npm run n8n:webhook -- <path> [json] [prod\|test]` | POST a JSON test payload to `/webhook/<path>` (`prod`) or `/webhook-test/<path>` (`test`) |

---

## Environment Variables Reference

All variables are documented in [.env.example](.env.example):

| Variable | Required | Default | Description |
|---|---|---|---|
| `N8N_API_URL` | Yes | `http://localhost:5678` | Base URL of your n8n instance (no trailing slash) |
| `N8N_API_KEY` | Yes | — | n8n Public API Key (`X-N8N-API-KEY` header) |
| `N8N_MCP_ACCESS_TOKEN` | No | — | Instance-level MCP token (for n8n 2.12+ instance MCP features) |
| `N8N_CF_CLIENT_ID` | No | — | Cloudflare Access Zero Trust client ID header |
| `N8N_CF_CLIENT_SECRET` | No | — | Cloudflare Access Zero Trust client secret header |
| `WEBHOOK_SECURITY_MODE` | No | Auto | `n8n-mcp` SSRF mode (`strict`, `moderate`, `permissive`); auto-sets `moderate` for localhost / `host.docker.internal` |
| `N8N_PORT` | No | `5678` | Host port mapped by `docker-compose.yml` |
| `N8N_HOST` | No | `localhost` | Hostname passed to local Docker n8n |
| `N8N_PROTOCOL` | No | `http` | Protocol (`http` / `https`) for local Docker n8n |
| `WEBHOOK_URL` | No | `http://localhost:5678/` | External webhook base URL for local Docker n8n |
| `GENERIC_TIMEZONE` | No | `UTC` | Timezone (`GENERIC_TIMEZONE` and `TZ`) for local Docker n8n |
| `N8N_ENCRYPTION_KEY` | No | — | Encryption key for local Docker n8n credentials |

---

## Workspace Structure

```text
.
├── AGENTS.md                  # Workspace rules, pipeline protocol, and n8n-mcp gotchas
├── opencode.jsonc             # Hard .env deny policies + local n8n MCP server definition
├── .env.example               # Template for .env (copy to .env; never commit .env)
├── .mcp.example.json          # Optional HTTP MCP config template (copy to .mcp.json)
├── docker-compose.yml         # Optional local n8n Docker Compose service
├── package.json               # npm run n8n:* scripts and n8n-mcp dependency
├── scripts/
│   ├── load-env.mjs           # Internal .env parser and secret redactor
│   ├── n8n.mjs                # Secret-safe n8n Public REST API CLI
│   ├── run-n8n-mcp.mjs        # Launches local n8n-mcp stdio wrapper with .env loaded
│   └── run-n8n-mcp.sh         # POSIX launcher used by opencode.jsonc
├── .opencode/
│   ├── agents/                # n8n-orchestrator, n8n-architect, n8n-builder, n8n-qa
│   └── commands/              # /n8n-build, /n8n-agentic, /n8n-debug, /n8n-sync, /n8n-health
├── workflows/
│   ├── README.md              # Workflow sync instructions
│   └── agentic-assistant.json # Starter AI Agentic workflow
├── project-document/          # Local-only staging folder for project specs & exports
└── projects/                  # Local-only folder for per-project builders, libs, and tests
```

---

## Operational Notes & Troubleshooting

- **Updated `.env` not picked up by MCP:** Restart or reload the MCP connection (`/reload` or reconnect `n8n` in `/mcps`) because `scripts/run-n8n-mcp.mjs` loads `.env` at server startup.
- **Localhost SSRF errors in `n8n-mcp`:** Leave `WEBHOOK_SECURITY_MODE` blank for local instances so `scripts/run-n8n-mcp.mjs` automatically selects `moderate` for `localhost`, `127.0.0.1`, `::1`, and `host.docker.internal`.
- **Preserving n8n UI credentials:** Once credentials are attached to a deployed workflow in the n8n UI, prefer targeted `n8n_update_partial_workflow` operations over full-workflow overwrites (`npm run n8n:push`) unless the local JSON already carries the exact credential IDs.
- **Avoid concurrent edits:** Do not edit the same workflow in the n8n browser UI while an agent is applying `n8n_update_partial_workflow` updates.
- **Common `n8n-mcp` conventions:**
  - `addConnection` requires 4 separate string fields: `source`, `target`, `sourcePort`, `targetPort`.
  - `IF` node outputs must specify `branch: "true"` or `branch: "false"`.
  - AI Agent sub-nodes use `@n8n/n8n-nodes-langchain.*` types connected into the AI Agent via `ai_languageModel`, `ai_memory`, `ai_tool`, or `ai_outputParser`.
