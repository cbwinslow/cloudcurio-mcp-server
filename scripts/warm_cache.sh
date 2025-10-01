#!/usr/bin/env bash
set -euo pipefail
BASE="${BASE:-https://<your-domain>}"
curl -fsSL "$BASE/api/mcp/health" >/dev/null || true
curl -fsSL "$BASE/api/mcp/index.json" >/dev/null || true
for s in globalping slack github; do
  curl -fsSL "$BASE/api/mcp/servers/$s.json" >/dev/null || true
done
