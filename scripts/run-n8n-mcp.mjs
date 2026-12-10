import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadWorkspaceEnv, ROOT_DIR } from "./load-env.mjs";

const { env } = loadWorkspaceEnv();

const OPTIONAL_KEYS = [
  "N8N_API_URL",
  "N8N_API_KEY",
  "N8N_MCP_ACCESS_TOKEN",
  "N8N_CF_CLIENT_ID",
  "N8N_CF_CLIENT_SECRET",
  "WEBHOOK_SECURITY_MODE",
];

for (const key of OPTIONAL_KEYS) {
  if (!env[key] || !String(env[key]).trim()) {
    delete env[key];
  } else {
    env[key] = String(env[key]).trim();
  }
}

// Strip trailing slash from N8N_API_URL if present
if (env.N8N_API_URL) {
  env.N8N_API_URL = env.N8N_API_URL.replace(/\/+$/, "");

  // n8n-mcp SSRF gate blocks localhost under default `strict` mode;
  // auto-switch to `moderate` for local instances unless explicitly configured.
  if (!env.WEBHOOK_SECURITY_MODE) {
    try {
      const host = new URL(env.N8N_API_URL).hostname.toLowerCase();
      if (
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "::1" ||
        host === "host.docker.internal"
      ) {
        env.WEBHOOK_SECURITY_MODE = "moderate";
      }
    } catch {
      // Invalid URL will be handled by n8n-mcp without exposing the value
    }
  }
}

// Required stdio MCP settings so stdout stays strictly JSON-RPC
env.MCP_MODE = "stdio";
env.LOG_LEVEL = "error";
env.DISABLE_CONSOLE_OUTPUT = "true";

const localEntry = path.join(
  ROOT_DIR,
  "node_modules",
  "n8n-mcp",
  "dist",
  "mcp",
  "stdio-wrapper.js"
);

if (!fs.existsSync(localEntry)) {
  process.stderr.write(
    "n8n-mcp is not installed. Run `npm install` in the workspace root.\n"
  );
  process.exit(1);
}

const child = spawn(process.execPath, [localEntry], {
  cwd: ROOT_DIR,
  env,
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => {
    if (!child.killed) {
      child.kill(signal);
    }
  });
}

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(code ?? 0);
  }
});
