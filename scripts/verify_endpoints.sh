#!/usr/bin/env bash
set -euo pipefail
BASE="${BASE:-https://<your-domain>}"
curl -fsS "$BASE/api/mcp/health" | jq -e '.ok == true' >/dev/null || exit 1
