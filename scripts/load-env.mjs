import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, "..");
const ENV_PATH = path.join(ROOT_DIR, ".env");

const SAFE_COMMON_VALUES = new Set([
  "true",
  "false",
  "http",
  "https",
  "localhost",
  "5678",
  "UTC",
  "strict",
  "moderate",
  "permissive",
  "stdio",
  "error",
]);

function parseEnvContent(content) {
  const parsed = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;

    const normalized = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eqIndex = normalized.indexOf("=");
    if (eqIndex <= 0) continue;

    const key = normalized.slice(0, eqIndex).trim();
    let value = normalized.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      const commentIdx = value.indexOf(" #");
      if (commentIdx !== -1) {
        value = value.slice(0, commentIdx).trim();
      }
    }

    parsed[key] = value;
  }
  return parsed;
}

/**
 * Loads `.env` directly inside the runtime process without printing values.
 * Returns { env, envFilePresent, redact }.
 */
export function loadWorkspaceEnv() {
  const env = { ...process.env };
  const secretValues = new Set();
  let envFilePresent = false;

  if (fs.existsSync(ENV_PATH)) {
    envFilePresent = true;
    const raw = fs.readFileSync(ENV_PATH, "utf8");
    const fileVars = parseEnvContent(raw);

    for (const [key, value] of Object.entries(fileVars)) {
      if (value !== "") {
        env[key] = value;
        if (value.length >= 4 && !SAFE_COMMON_VALUES.has(value)) {
          secretValues.add(value);
        }
      }
    }
  }

  for (const [key, value] of Object.entries(env)) {
    if (
      value &&
      value.length >= 4 &&
      /(KEY|TOKEN|SECRET|PASSWORD|PASS|AUTH|API_URL)/i.test(key) &&
      !SAFE_COMMON_VALUES.has(value)
    ) {
      secretValues.add(value);
    }
  }

  const orderedSecrets = [...secretValues].sort((a, b) => b.length - a.length);

  function redact(input) {
    let text = typeof input === "string" ? input : String(input ?? "");
    for (const secret of orderedSecrets) {
      text = text.split(secret).join("[REDACTED]");
    }
    return text;
  }

  return { env, envFilePresent, redact };
}
