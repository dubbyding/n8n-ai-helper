# n8n Workflows

Every automation created or synced in this workspace lives here as version-controlled JSON.

## Starter Workflow
- `workflows/agentic-assistant.json` — Ready-to-deploy **AI Agentic Workflow** (`Webhook` → `AI Agent` with OpenAI Chat Model, Window Buffer Memory, and Calculator Tool → `Respond to Webhook`).
  - After pushing to n8n (`npm run n8n:push workflows/agentic-assistant.json`), open the workflow in the n8n UI, attach your LLM credential on the **OpenAI Chat Model** node (or swap in Anthropic / Gemini / Ollama), and activate it.
  - Test it via:
    ```sh
    npm run n8n:webhook -- agent-assistant '{"sessionId":"demo-1","message":"What is 42 * 1337?"}'
    ```

## Syncing with n8n
- Pull all workflows from n8n: `npm run n8n:pull`
- Push a local workflow file: `npm run n8n:push workflows/<file>.json`
- Activate / deactivate: `npm run n8n:activate <id>` / `npm run n8n:deactivate <id>`
- Tracked local-to-remote IDs are stored in `workflows/.manifest.json`.
