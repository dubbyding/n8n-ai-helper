---
description: Build an n8n AI Agentic workflow (LLM + memory + tools + guardrails)
agent: n8n-orchestrator
---

Design and build an **n8n AI Agentic workflow** using `@n8n/n8n-nodes-langchain.agent` (plus appropriate chat model, memory, tools, structured output/guardrails, and trigger) for:

$ARGUMENTS

Follow the full `n8n-architect` -> `n8n-builder` -> `n8n-qa` pipeline:
1. Search existing AI agent templates and verify exact `@n8n/n8n-nodes-langchain.*` node schemas and `typeVersion`s via `n8n-mcp`.
2. Ensure proper AI sub-node connections (`ai_languageModel`, `ai_memory`, `ai_tool`, `ai_outputParser`).
3. Include explicit system instructions, input validation/fallbacks, and clean error handling.
4. Save to `workflows/<slug>.json`, run multi-level validation, deploy when connected, and report credentials to link in n8n UI.
