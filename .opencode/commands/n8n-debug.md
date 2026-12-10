---
description: Diagnose and fix failing executions for an n8n workflow
agent: n8n-orchestrator
---

Debug the n8n workflow: $ARGUMENTS

1. Use `n8n-qa` to inspect recent executions (`n8n_executions` with `mode: "error"`), validate the workflow (`n8n_validate_workflow`), and isolate the failing node and upstream payload.
2. Hand the root cause to `n8n-builder` to apply a validated fix (updating both n8n and the local `workflows/` JSON file).
3. Re-verify with `n8n-qa` and summarize the root cause, fix, and test result.
