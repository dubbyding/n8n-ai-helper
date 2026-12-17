# Project Documents

Local staging directory for source specifications, workflow exports, and reference materials used to design and build n8n automations in this workspace.

## Git Hygiene

`project-document/.gitignore` ignores every file in this folder except `.gitignore` and `README.md`. Any specs, workflow exports, or sample files you place here stay local to your machine and will not be committed to git.

## What to Place Here

- **Workflow specs & user journeys** (`.md`, `.pdf`, `.txt`) — functional requirements, branching rules, message copy, and SLAs
- **Existing n8n workflow exports** (`.json`) — workflows exported from n8n to refactor, debug, or migrate
- **API & webhook schemas** (`.json`, `.yaml`) — sample webhook payloads, OpenAPI specs, or endpoint contracts
- **Anonymized sample data** (`.csv`, `.xlsx`) — FAQ tables, lookup fixtures, or column schemas

## What NOT to Place Here

- **Secrets or credentials** — never store `.env` files, API keys, bearer tokens, passwords, or private keys here.
  - Place n8n instance connection settings in the root `.env` (see `.env.example`).
  - Configure third-party integration credentials directly in the n8n UI credential store.
- **Sensitive production PII** — redact or anonymize customer records before placing sample exports here.

## How to Use

1. Drop your reference documents into `project-document/`.
2. Ask the agent (or run `/n8n-build` / `/n8n-agentic` in OpenCode) to design and build a workflow from those documents.
3. Generated n8n workflow JSONs are saved in `workflows/` (and any custom build/test scripts in `projects/<slug>/`).
