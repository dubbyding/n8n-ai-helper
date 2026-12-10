---
description: Design, build, validate, deploy, and test an n8n workflow end-to-end
agent: n8n-orchestrator
---

Build an n8n automation for the following goal using the full agentic pipeline (`n8n-architect` -> `n8n-builder` -> `n8n-qa`):

$ARGUMENTS

Remember:
- Never read or touch `.env`.
- Check n8n connectivity first; if offline, still design, build, and fully validate the workflow locally in `workflows/`.
- Save the workflow to `workflows/<slug>.json`, validate all nodes and connections, deploy if connected, and verify with QA.
