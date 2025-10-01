# MCP Registry Mirror on Cloudflare (Upgraded)

> **Date:** 2025-09-23  
> **Author:** CBW + ChatGPT (GPT-5 Thinking)  
> **Summary:** Public, curlable, cached **mirror** of the official MCP Registry with Cloudflare Workers (API/cache) + Pages (static) + GitHub Actions (cron deploy). Now includes **diff feed**, **trust scores**, and a **search** endpoint with optional Cloudflare Vectorize support.

## Endpoints
- `GET /api/mcp/health`
- `GET /api/mcp/index.json`
- `GET /api/mcp/servers/{slug}.json`
- `GET /api/mcp/servers/{slug}.score.json`
- `GET /api/mcp/install/{slug}.sh`
- `GET /api/mcp/install/by-tag.sh?tag={tag}`
- `GET /api/mcp/diff?since=YYYY-MM-DD`
- `GET /api/mcp/search?q=...`
- `GET /sitemap.xml`

## New endpoints & features
- **Diff feed**: incremental changes since a date (added/removed/updated)
- **Trust scores**: 0–100, based on GitHub stars/recency/issues, cached in `SCORES_KV`
- **Search**: keyword search; if **Cloudflare Vectorize** bound as `MCP_VECTOR`, you can switch to semantic

## Bindings
- **REGISTRY_KV** – cache of index/server JSON
- **SCORES_KV** – trust scores
- **MCP_VECTOR** – *(optional)* Cloudflare Vectorize index
- **GITHUB_TOKEN** – *(optional)* increases GitHub API rate limit for score computation

## Deploy
```bash
npm i -g wrangler
# Edit wrangler.jsonc: set <your_zone_id>, <your-domain>, <your_kv_id>, <your_scores_kv_id>, <your_vectorize_index_name>
wrangler deploy
```

## GitHub Actions
- Hourly deploy + cache warmup. Add `CLOUDFLARE_API_TOKEN`, and optionally `CF_ACCOUNT_ID`, `GITHUB_TOKEN` as repo secrets.

## Scripts
- `scripts/warm_cache.sh` – prefetch common endpoints
- `scripts/verify_endpoints.sh` – CI checks
- `scripts/init_and_push.sh` – initialize repo and push to GitHub

## Roadmap
- Populate Vectorize with embeddings (offline builder action) and flip `/api/mcp/search` to vector mode.
- Expand `/api/mcp/diff` to paginate multiple records from KV.
- Add curated tags & categories and richer installers.
