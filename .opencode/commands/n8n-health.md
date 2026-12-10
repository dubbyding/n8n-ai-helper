---
description: Check n8n API connectivity and n8n-mcp status without reading .env
---

Check workspace connectivity without ever reading `.env`:
1. Run `npm run n8n:health`.
2. Call `n8n_health_check` via Code Mode (`tools.n8n.n8n_health_check`) if the `n8n` MCP server is connected.
3. Report whether `.env` variables are configured (boolean only), whether the n8n Public API is reachable, whether `n8n-mcp` is connected, and what next step (if any) the user should take.
