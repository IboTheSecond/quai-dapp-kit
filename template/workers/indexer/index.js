// Cron indexer skeleton. One Worker, one cron, writes D1. Clients never touch the RPC for history.
// Bounded block windows + backoff. Cursor lives in D1. Heartbeat KV key written once per run.

const WINDOW = 500; // blocks per getLogs call; shrink on RPC complaints
const MAX_WINDOWS_PER_RUN = 10; // hard cap so a run always finishes
const MAX_RETRIES = 4;

async function rpc(url, method, params) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || 'rpc error');
  return j.result;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Retry with exponential backoff on "too many concurrent log queries" and rate limits. */
export async function withBackoff(fn, retries = MAX_RETRIES) {
  let delay = 500;
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const busy = /too many concurrent|rate limit|429/i.test(e.message);
      if (!busy || i >= retries) throw e;
      await sleep(delay);
      delay *= 2;
    }
  }
}

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(run(env));
  },
};

async function run(env) {
  const row = await env.DB.prepare("SELECT value FROM meta WHERE key = 'cursor'").first();
  let cursor = row ? Number(row.value) : Number(env.START_BLOCK || 0);

  const head = parseInt(await withBackoff(() => rpc(env.RPC_URL, 'quai_blockNumber', [])), 16);
  let windows = 0;

  while (cursor < head && windows < MAX_WINDOWS_PER_RUN) {
    const from = cursor + 1;
    const to = Math.min(cursor + WINDOW, head);
    const logs = await withBackoff(() =>
      rpc(env.RPC_URL, 'quai_getLogs', [{
        address: env.CONTRACT_ADDRESS, // must be checksummed; the RPC rejects lowercase
        fromBlock: '0x' + from.toString(16),
        toBlock: '0x' + to.toString(16),
      }]),
    );
    const stmts = logs.map((l) =>
      env.DB.prepare('INSERT OR IGNORE INTO events (tx_hash, log_index, block, topic0, data) VALUES (?, ?, ?, ?, ?)')
        .bind(l.transactionHash, parseInt(l.logIndex, 16), parseInt(l.blockNumber, 16), l.topics[0], l.data),
    );
    stmts.push(env.DB.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('cursor', ?)").bind(String(to)));
    await env.DB.batch(stmts); // events + cursor advance atomically
    cursor = to;
    windows++;
  }

  // Heartbeat: exactly one KV write per run, never per request or per window.
  await env.KV.put('indexer:heartbeat', JSON.stringify({ ts: Date.now(), cursor, head }), { expirationTtl: 3600 });
}
