#!/usr/bin/env node
/**
 * Secret-safe n8n Public REST API CLI helper.
 * Loads `.env` directly inside Node and redacts all `.env` values from output.
 */

import fs from "node:fs";
import path from "node:path";
import { loadWorkspaceEnv, ROOT_DIR } from "./load-env.mjs";

const { env, envFilePresent, redact } = loadWorkspaceEnv();

const WORKFLOWS_DIR = path.join(ROOT_DIR, "workflows");
const MANIFEST_PATH = path.join(WORKFLOWS_DIR, ".manifest.json");

function getApiConfig() {
  const rawUrl = (env.N8N_API_URL || "").trim().replace(/\/+$/, "");
  const apiKey = (env.N8N_API_KEY || "").trim();
  const cfId = (env.N8N_CF_CLIENT_ID || "").trim();
  const cfSecret = (env.N8N_CF_CLIENT_SECRET || "").trim();
  const mcpToken = (env.N8N_MCP_ACCESS_TOKEN || "").trim();
  return { rawUrl, apiKey, cfId, cfSecret, mcpToken };
}

function buildHeaders(cfg, includeJson = true) {
  const headers = {
    Accept: "application/json",
  };
  if (includeJson) {
    headers["Content-Type"] = "application/json";
  }
  if (cfg.apiKey) {
    headers["X-N8N-API-KEY"] = cfg.apiKey;
  }
  if (cfg.cfId && cfg.cfSecret) {
    headers["CF-Access-Client-Id"] = cfg.cfId;
    headers["CF-Access-Client-Secret"] = cfg.cfSecret;
  }
  return headers;
}

async function apiRequest(apiPath, options = {}) {
  const cfg = getApiConfig();
  if (!cfg.rawUrl || !cfg.apiKey) {
    throw new Error(
      "Missing N8N_API_URL or N8N_API_KEY in .env. Fill in .env and try again."
    );
  }

  const url = `${cfg.rawUrl}/api/v1${apiPath}`;
  const response = await fetch(url, {
    method: options.method || "GET",
    headers: buildHeaders(cfg, options.body !== undefined),
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  if (!response.ok) {
    const detail = json?.message || text || response.statusText;
    throw new Error(`HTTP ${response.status}: ${redact(detail)}`);
  }

  return json;
}

function loadManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  } catch {
    return {};
  }
}

function saveManifest(manifest) {
  fs.mkdirSync(WORKFLOWS_DIR, { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
}

function slugify(name) {
  return (
    String(name || "workflow")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "workflow"
  );
}

function sanitizeWorkflowForApi(wf) {
  const payload = {
    name: wf.name || "Untitled Workflow",
    nodes: Array.isArray(wf.nodes) ? wf.nodes : [],
    connections: wf.connections || {},
    settings: wf.settings || {},
  };
  if (wf.staticData !== undefined && wf.staticData !== null) {
    payload.staticData = wf.staticData;
  }
  return payload;
}

function printJson(obj) {
  console.log(redact(JSON.stringify(obj, null, 2)));
}

async function cmdHealth() {
  const cfg = getApiConfig();
  const status = {
    envFilePresent,
    configured: {
      N8N_API_URL: Boolean(cfg.rawUrl),
      N8N_API_KEY: Boolean(cfg.apiKey),
      N8N_MCP_ACCESS_TOKEN: Boolean(cfg.mcpToken),
      CLOUDFLARE_ACCESS: Boolean(cfg.cfId && cfg.cfSecret),
    },
    apiReachable: false,
  };

  if (!cfg.rawUrl || !cfg.apiKey) {
    status.message =
      "Set N8N_API_URL and N8N_API_KEY in .env, then run `/reload` in OpenCode.";
    printJson(status);
    return;
  }

  try {
    const data = await apiRequest("/workflows?limit=1");
    status.apiReachable = true;
    status.sampleWorkflowCount = Array.isArray(data?.data)
      ? data.data.length
      : 0;
    status.message = "Connected to n8n Public API successfully.";
  } catch (err) {
    status.error = redact(err.message);
  }
  printJson(status);
}

async function cmdList() {
  const res = await apiRequest("/workflows?limit=100");
  const rows = (res?.data || []).map((w) => ({
    id: w.id,
    name: w.name,
    active: Boolean(w.active),
    updatedAt: w.updatedAt,
    nodeCount: Array.isArray(w.nodes) ? w.nodes.length : undefined,
  }));
  printJson({ count: rows.length, workflows: rows });
}

async function cmdPull(target) {
  fs.mkdirSync(WORKFLOWS_DIR, { recursive: true });
  const manifest = loadManifest();

  let workflows = [];
  if (target && target !== "all") {
    const single = await apiRequest(`/workflows/${encodeURIComponent(target)}`);
    workflows = [single];
  } else {
    const list = await apiRequest("/workflows?limit=100");
    workflows = list?.data || [];
  }

  const saved = [];
  for (const wf of workflows) {
    const filename = `${slugify(wf.name)}--${wf.id}.json`;
    const filePath = path.join(WORKFLOWS_DIR, filename);
    fs.writeFileSync(filePath, JSON.stringify(wf, null, 2) + "\n");
    manifest[filename] = {
      id: wf.id,
      name: wf.name,
      syncedAt: new Date().toISOString(),
    };
    saved.push({ id: wf.id, name: wf.name, file: `workflows/${filename}` });
  }

  saveManifest(manifest);
  printJson({ pulled: saved.length, files: saved });
}

async function cmdPush(fileArg, explicitId) {
  if (!fileArg) {
    throw new Error("Usage: node scripts/n8n.mjs push <workflow-file.json> [workflowId]");
  }
  const resolved = path.resolve(ROOT_DIR, fileArg);
  if (!fs.existsSync(resolved)) {
    throw new Error(`File not found: ${fileArg}`);
  }

  const wf = JSON.parse(fs.readFileSync(resolved, "utf8"));
  const relKey = path.relative(WORKFLOWS_DIR, resolved);
  const manifest = loadManifest();
  const targetId = explicitId || wf.id || manifest[relKey]?.id;

  const payload = sanitizeWorkflowForApi(wf);
  let result;
  let action;

  if (targetId) {
    result = await apiRequest(`/workflows/${encodeURIComponent(targetId)}`, {
      method: "PUT",
      body: payload,
    });
    action = "updated";
  } else {
    result = await apiRequest("/workflows", {
      method: "POST",
      body: payload,
    });
    action = "created";
  }

  manifest[relKey] = {
    id: result.id,
    name: result.name,
    syncedAt: new Date().toISOString(),
  };
  saveManifest(manifest);

  printJson({
    action,
    id: result.id,
    name: result.name,
    active: Boolean(result.active),
  });
}

async function cmdSetActive(id, active) {
  if (!id) {
    throw new Error(`Usage: node scripts/n8n.mjs ${active ? "activate" : "deactivate"} <workflowId>`);
  }
  const endpoint = `/workflows/${encodeURIComponent(id)}/${active ? "activate" : "deactivate"}`;
  const result = await apiRequest(endpoint, { method: "POST" });
  printJson({
    id: result.id || id,
    name: result.name,
    active: Boolean(result.active ?? active),
  });
}

async function cmdExecutions(workflowId) {
  const query = new URLSearchParams({ limit: "20" });
  if (workflowId) query.set("workflowId", workflowId);
  const res = await apiRequest(`/executions?${query.toString()}`);
  const rows = (res?.data || []).map((e) => ({
    id: e.id,
    workflowId: e.workflowId,
    status: e.status,
    mode: e.mode,
    startedAt: e.startedAt,
    stoppedAt: e.stoppedAt,
  }));
  printJson({ count: rows.length, executions: rows });
}

async function cmdWebhook(webhookPath, payloadArg, mode = "prod") {
  const cfg = getApiConfig();
  if (!cfg.rawUrl) {
    throw new Error("Missing N8N_API_URL in .env.");
  }
  if (!webhookPath) {
    throw new Error(
      "Usage: node scripts/n8n.mjs webhook <path> ['{\"key\":\"value\"}'] [prod|test]"
    );
  }
  const prefix = mode === "test" ? "webhook-test" : "webhook";
  const cleanPath = webhookPath.replace(/^\/+/, "");
  const url = `${cfg.rawUrl}/${prefix}/${cleanPath}`;
  const body = payloadArg ? JSON.parse(payloadArg) : {};

  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (cfg.cfId && cfg.cfSecret) {
    headers["CF-Access-Client-Id"] = cfg.cfId;
    headers["CF-Access-Client-Secret"] = cfg.cfSecret;
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let parsed = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // keep raw text
  }

  printJson({
    status: response.status,
    ok: response.ok,
    mode,
    path: cleanPath,
    response: parsed,
  });
}

const [, , command, ...args] = process.argv;

try {
  switch (command) {
    case "health":
      await cmdHealth();
      break;
    case "list":
      await cmdList();
      break;
    case "pull":
      await cmdPull(args[0]);
      break;
    case "push":
      await cmdPush(args[0], args[1]);
      break;
    case "activate":
      await cmdSetActive(args[0], true);
      break;
    case "deactivate":
      await cmdSetActive(args[0], false);
      break;
    case "executions":
      await cmdExecutions(args[0]);
      break;
    case "webhook":
      await cmdWebhook(args[0], args[1], args[2]);
      break;
    default:
      console.log(
        [
          "Usage: node scripts/n8n.mjs <command> [args]",
          "",
          "Commands:",
          "  health                                  Check .env configuration & n8n API connectivity",
          "  list                                    List workflows on your n8n instance",
          "  pull [workflowId|all]                   Download workflow(s) into workflows/",
          "  push <file.json> [workflowId]           Create or update a workflow in n8n",
          "  activate <workflowId>                   Activate a workflow",
          "  deactivate <workflowId>                 Deactivate a workflow",
          "  executions [workflowId]                 List recent workflow executions",
          "  webhook <path> [json] [prod|test]       POST test payload to an n8n webhook",
        ].join("\n")
      );
      process.exit(command ? 1 : 0);
  }
} catch (err) {
  console.error(redact(`Error: ${err.message}`));
  process.exit(1);
}
