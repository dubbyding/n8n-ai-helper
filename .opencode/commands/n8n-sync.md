---
description: Pull workflows from your n8n instance into workflows/ and summarize them
---

Run `npm run n8n:pull` (or use `n8n_list_workflows` / `n8n_get_workflow` if MCP is connected) to sync workflows from the configured n8n instance into `workflows/`.
Never read `.env`.
Summarize the synced workflows (name, ID, active status, trigger type, and local file path).
