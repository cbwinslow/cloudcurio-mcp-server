/**
 * File: src/worker.js
 * Date: 2025-09-23
 * Author: CBW + ChatGPT (GPT-5 Thinking)
 * Summary:
 *   Cloudflare Worker providing a curl-friendly, cached mirror for
 *   the official MCP Registry. Adds installer endpoints, diff feed,
 *   trust scores, and search (Vectorize optional).
 */

const CONF = {
  upstreamBase: "https://registry.modelcontextprotocol.io",
  kvTtlSeconds: 3600, // 1 hour KV TTL
  cfCacheTtl: 300,    // 5 minutes edge cache
  userAgent: "CBW-MCP-Mirror/1.1"
};

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const { pathname, searchParams } = url;
    try {
      if (pathname === "/api/mcp/health") return json({ ok: true, ts: Date.now() });

      if (pathname === "/api/mcp/index.json")
        return cacheOrProxyJson(env, "index.json", `${CONF.upstreamBase}/index.json`);

      let m = pathname.match(/^\/api\/mcp\/servers\/([\w\-.]+)\.json$/);
      if (m) {
        const slug = m[1];
        return cacheOrProxyJson(env, `servers:${slug}`, `${CONF.upstreamBase}/servers/${slug}.json`);
      }

      m = pathname.match(/^\/api\/mcp\/servers\/([\w\-.]+)\.score\.json$/);
      if (m) {
        const slug = m[1];
        return getScore(env, slug);
      }

      m = pathname.match(/^\/api\/mcp\/install\/([\w\-.]+)\.sh$/);
      if (m) {
        const slug = m[1];
        return installerForSlug(env, slug);
      }

      if (pathname === "/api/mcp/install/by-tag.sh") {
        const tag = (searchParams.get("tag") || "").toLowerCase();
        return installerByTag(env, tag);
      }

      if (pathname === "/api/mcp/diff") {
        const since = searchParams.get("since") || "";
        return getDiffSince(env, since);
      }

      if (pathname === "/api/mcp/search") {
        const q = (searchParams.get("q") || "").trim();
        if (!q) return json({ ok:false, error:"Missing q" }, 400);
        return searchServers(env, q);
      }

      if (pathname === "/sitemap.xml") return dynamicSitemap(env, url);

      return new Response("Not found", { status: 404 });
    } catch (e) {
      return json({ ok:false, error:String(e) }, 500);
    }
  },

  // Hourly cron: refresh index, write diff, recompute scores (top N)
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runCron(env).catch(()=>{}));
  }
};

async function runCron(env) {
  const fresh = await fetch(`${CONF.upstreamBase}/index.json`, {
    headers: { "user-agent": CONF.userAgent },
    cf: { cacheTtl: CONF.cfCacheTtl, cacheEverything: true }
  });
  if (!fresh.ok) return;
  const text = await fresh.text();
  const prev = await env.REGISTRY_KV.get("index.json", "text");
  await env.REGISTRY_KV.put("index.json", text, { expirationTtl: CONF.kvTtlSeconds });

  // diffs (store latest only for simplicity)
  try {
    const diff = computeDiff(prev || "[]", text);
    if (diff.added.length || diff.removed.length || diff.updated.length) {
      const record = { ts: Date.now(), ...diff };
      await env.REGISTRY_KV.put("changelog:latest", JSON.stringify(record), { expirationTtl: 60*60*24*30 });
    }
  } catch {}

  // trust scores
  try {
    const list = JSON.parse(text);
    const top = list.slice(0, Math.min(50, list.length)); // tune as needed
    for (const s of top) {
      const slug = s.slug || (s.name || "").toLowerCase().replace(/[^a-z0-9\-]+/g, "-");
      const repo = guessGithubRepo(s);
      const score = await computeTrustScore(repo, env);
      await env.SCORES_KV.put(`score:${slug}`, JSON.stringify({ slug, repo, score, ts: Date.now() }), { expirationTtl: 60*60*6 });
    }
  } catch {}
}

/** Cache JSON via KV + edge */
async function cacheOrProxyJson(env, key, upstream) {
  const cached = await env.REGISTRY_KV.get(key, "text");
  if (cached) {
    return new Response(cached, {
      headers: {
        "content-type":"application/json; charset=utf-8",
        "cache-control":"public, max-age=3600",
        "x-mirror-cache":"kv"
      }
    });
  }
  const r = await fetch(upstream, {
    headers: { "user-agent": CONF.userAgent },
    cf: { cacheTtl: CONF.cfCacheTtl, cacheEverything: true }
  });
  if (!r.ok) return new Response(JSON.stringify({ ok:false, upstream_status:r.status }), { status: 502, headers: { "content-type":"application/json" }});
  const text = await r.text();
  await env.REGISTRY_KV.put(key, text, { expirationTtl: CONF.kvTtlSeconds });
  return new Response(text, {
    headers: {
      "content-type":"application/json; charset=utf-8",
      "cache-control":"public, max-age=3600",
      "x-mirror-cache":"miss"
    }
  });
}

/** Diff helpers */
function computeDiff(prevText, currText) {
  let a = []; let b = [];
  try { a = JSON.parse(prevText) } catch {}
  try { b = JSON.parse(currText) } catch {}
  const key = x => (x.slug || (x.name || "").toLowerCase().replace(/[^a-z0-9\-]+/g, "-"));
  const A = new Map(a.map(x => [key(x), x]));
  const B = new Map(b.map(x => [key(x), x]));
  const added=[], removed=[], updated=[];
  for (const [k,v] of B) {
    if (!A.has(k)) added.push(k);
    else if (JSON.stringify(A.get(k)) !== JSON.stringify(v)) updated.push(k);
  }
  for (const [k] of A) if (!B.has(k)) removed.push(k);
  return { added, removed, updated };
}

async function getDiffSince(env, since) {
  let sinceTs = 0;
  if (since) {
    const m = since.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) sinceTs = Date.UTC(+m[1], +m[2]-1, +m[3]);
  }
  const latest = await env.REGISTRY_KV.get("changelog:latest", "text");
  const records = latest ? [JSON.parse(latest)] : [];
  const out = records.filter(r => !sinceTs || r.ts >= sinceTs);
  return new Response(JSON.stringify({ ok:true, records: out }), { headers: { "content-type":"application/json" }});
}

/** Trust scores */
async function getScore(env, slug) {
  const v = await env.SCORES_KV.get(`score:${slug}`, "text");
  if (v) return new Response(v, { headers: { "content-type":"application/json" }});
  return json({ slug, score: null, note: "No score computed yet" });
}
function guessGithubRepo(s) {
  const fields = [s.repository, s.homepage, s.url, s.source];
  for (const f of fields) {
    if (typeof f === "string" && f.includes("github.com/")) {
      const m = f.match(/github\.com\/([^\/]+\/[^\/#]+)/);
      if (m) return m[1];
    }
  }
  return null;
}
async function computeTrustScore(repo, env) {
  if (!repo) return 25;
  const headers = { "user-agent": CONF.userAgent, "accept":"application/vnd.github+json" };
  if (env.GITHUB_TOKEN) headers.authorization = `Bearer ${env.GITHUB_TOKEN}`;
  let stars=0, pushed=0, openIssues=0;
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}`, { headers });
    if (r.ok) {
      const j = await r.json();
      stars = j.stargazers_count || 0;
      openIssues = j.open_issues_count || 0;
      pushed = j.pushed_at ? Date.parse(j.pushed_at) : 0;
    }
  } catch {}
  const starsScore = Math.max(0, Math.min(50, Math.log2(stars+1)*10));
  const daysSincePush = pushed ? (Date.now()-pushed)/86400000 : 999;
  const recencyScore = Math.max(0, 40 - Math.min(40, daysSincePush/7));
  const issuesPenalty = Math.max(0, 10 - Math.min(10, Math.log2(openIssues+1)*2));
  let score = Math.round(starsScore + recencyScore + issuesPenalty);
  return Math.max(0, Math.min(100, score));
}

/** Installers */
async function installerForSlug(env, slug) {
  const serverRes = await cacheOrProxyJson(env, `servers:${slug}`, `${CONF.upstreamBase}/servers/${slug}.json`);
  const body = await serverRes.text();
  let data = {}; try { data = JSON.parse(body) } catch {}
  const name = data?.name || slug;
  const install = data?.install || {};
  const command = install.command || install.shell || "";
  const homepage = data?.homepage || data?.repository || data?.url || "https://registry.modelcontextprotocol.io";
  const sh = `#!/usr/bin/env bash
set -euo pipefail
log(){ printf "[mcp-install] %s\\n" "$*" >&2; }
log "Installing '${name}' (slug: ${slug})"
${command and 'cmd="'+command.replace('"','\\"')+'" ' or 'cmd="" # no explicit install command found'}
if [ -n "$cmd" ]; then
  log "Running: $cmd"
  eval "$cmd"
else
  log "No install command in manifest; manual install:"
  log "${homepage}"
fi
log "Done."
`;
  return new Response(sh, { headers: { "content-type":"application/x-sh", "cache-control":"public, max-age=600" }});
}

async function installerByTag(env, tag) {
  const idx = await env.REGISTRY_KV.get("index.json", "text");
  let list=[]; try { list = JSON.parse(idx || "[]") } catch {}
  const matches = list.filter(x => (Array.isArray(x.tags) && x.tags.map(t=>String(t).toLowerCase()).includes(tag)));
  const base = '${'+'MCP_BASE:-https://<your-domain>'+'}';
  const lines = [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    f'export MCP_BASE="${base}"',
    f'echo "[mcp-install] Installing tag: {tag} ({len(matches)} matches)"'
  ];
  for (const s of matches) {
    const slug = (s.slug || (s.name||"").toLowerCase().replace(/[^a-z0-9\-]+/g,"-"));
    lines.push(f'curl -fsSL "$MCP_BASE/api/mcp/install/{slug}.sh" | bash');
  }
  return new Response(lines.join("\\n"), { headers: { "content-type":"application/x-sh" }});
}

/** Search (Vectorize optional -> placeholder), fallback keyword */
async function searchServers(env, q) {
  if (env.MCP_VECTOR && env.MCP_VECTOR.query) {
    try {
      // Placeholder: actual embeddings/ingest to be added later.
      return json({ ok:true, mode:"vector", results:[], note:"Vector index empty or not populated yet; using keyword fallback when unbound." });
    } catch {}
  }
  const idx = await env.REGISTRY_KV.get("index.json", "text");
  let list=[]; try { list = JSON.parse(idx || "[]") } catch {}
  const qq = q.toLowerCase();
  const results = list.map(s => {
    const hay = JSON.stringify(s).toLowerCase();
    const score = hay.includes(qq) ? qq.length : 0;
    return { slug: (s.slug || (s.name||"").toLowerCase().replace(/[^a-z0-9\-]+/g,"-")), name: s.name, score };
  }).filter(r => r.score>0).sort((a,b)=>b.score-a.score).slice(0,25);
  return json({ ok:true, mode:"keyword", results });
}

/** Utilities */
function json(obj, status=200) {
  return new Response(JSON.stringify(obj), { status, headers: { "content-type":"application/json; charset=utf-8" }});
}
