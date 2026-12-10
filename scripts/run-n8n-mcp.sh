#!/bin/sh
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)

NODE_BIN=""
if command -v node >/dev/null 2>&1; then
  NODE_BIN=$(command -v node)
elif [ -d "$HOME/.nvm/versions/node" ]; then
  NODE_BIN=$(ls -1 "$HOME/.nvm/versions/node"/*/bin/node 2>/dev/null | sort -V | tail -n 1 || true)
fi

if [ -z "$NODE_BIN" ] || [ ! -x "$NODE_BIN" ]; then
  echo "Unable to locate node binary for n8n-mcp." >&2
  exit 1
fi

exec "$NODE_BIN" "$SCRIPT_DIR/run-n8n-mcp.mjs"
