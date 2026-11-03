// GET /api/health - cached 30s at the edge via caches.default.
// Function responses are NOT CDN-cached automatically: you must use the Cache API.
export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default;
  const key = new Request(new URL(request.url).origin + '/api/health', { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;

  const res = new Response(JSON.stringify({ ok: true, ts: Date.now() }), {
    headers: {
      'content-type': 'application/json',
      'cache-control': 'public, max-age=10, s-maxage=30',
      'access-control-allow-origin': '*',
    },
  });
  waitUntil(cache.put(key, res.clone()));
  return res;
}
