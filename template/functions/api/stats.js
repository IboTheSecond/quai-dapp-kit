// GET /api/stats - reads D1 (written by the indexer cron), caches 30s with caches.default.
// Clients poll this URL. N viewers cost ~1 D1 read per 30s per edge location, not N.
export async function onRequestGet({ request, env, waitUntil }) {
  const cache = caches.default;
  const key = new Request(new URL(request.url).origin + '/api/stats', { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;

  let body = { cursor: null, events: 0, heartbeat: null };
  try {
    if (env.DB) {
      const cur = await env.DB.prepare("SELECT value FROM meta WHERE key = 'cursor'").first();
      const cnt = await env.DB.prepare('SELECT COUNT(*) AS n FROM events').first();
      body = { cursor: cur ? Number(cur.value) : null, events: cnt ? cnt.n : 0 };
    }
    // Reading KV is fine; the indexer writes this key at most once per run.
    if (env.KV) body.heartbeat = await env.KV.get('indexer:heartbeat');
  } catch (e) {
    return new Response(JSON.stringify({ error: 'stats unavailable' }), {
      status: 503,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  }

  const res = new Response(JSON.stringify(body), {
    headers: {
      'content-type': 'application/json',
      'cache-control': 'public, max-age=10, s-maxage=30',
      'access-control-allow-origin': '*',
    },
  });
  waitUntil(cache.put(key, res.clone()));
  return res;
}
