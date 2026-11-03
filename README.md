<img src="assets/camel.svg" width="80">

# quai-dapp-kit

**The fastest way to ship a scalable dApp on Quai Network.**

A Vite + vanilla JS starter with the plumbing we use every day at Hartii Labs: Pelagus wallet connect, a chain guard, Quai-safe transaction helpers, edge-cached API functions, and a cron indexer. No framework. MIT. Quai-first: it is plain Vite, Cloudflare and EIP-1193 wallet code, and the helper module (`template/src/quai.js`) is the only Quai-specific part, so the rest carries to any EVM chain.

Live demo: https://kit.hartii.org

## 60-second quickstart

```bash
npx degit IboTheSecond/quai-dapp-kit/template my-dapp
cd my-dapp
npm install
npm test        # helper tests (checksum, zone check, gas default)
npm run dev     # open the printed URL, click "Connect Pelagus"
```

Ship it: `npm run build`, then deploy `dist/` to Cloudflare Pages (the `functions/` folder deploys with it).

## Architecture

```
 Browser (static HTML/JS from Pages CDN)
    |  poll every 15-30s
    v
 /api/stats  (Pages Function)  --caches.default, s-maxage=30-->  edge cache
    |  miss only
    v
 D1 (events, cursor) <---- writes ---- Indexer Worker (ONE cron)
                                            |
                                            v   bounded block windows + backoff
                                      Quai RPC (Cyprus-1)
 Browser --reads/estimates--> Quai RPC     Browser --signs--> Pelagus
 KV: one heartbeat key, written once per indexer run
```

## Scalability rules

1. **Static first.** The UI is plain files on Cloudflare Pages. Anything that can be pre-built is not computed per request.
2. **Pages Functions cache with `caches.default`.** Function responses are not CDN-cached automatically. See `template/functions/api/*.js`: `s-maxage=30` plus an explicit `cache.put`.
3. **Never write KV per request.** KV has tight daily write quotas. Write only from the cron, at most once per run (the heartbeat). Reads are fine.
4. **One indexer cron writes D1.** One Worker reads logs in bounded block windows, with backoff on "too many concurrent log queries", and advances a cursor in D1 in the same batch as the events. Clients never scan the chain.
5. **Clients poll a cached JSON.** 10,000 viewers hit the edge cache, not your database or the RPC.
6. **CSP headers.** `public/_headers` ships a strict policy that only allows the Quai RPC in `connect-src`. Tighten, never loosen casually.

## Quai gotchas

- **Checksum every address.** The RPC rejects all-lowercase addresses (`invalid checksum`) in `getBalance`, `getCode`, `getLogs` and at signing. Reads working proves nothing about writes. Use `checksum()` from `src/quai.js`.
- **Cyprus-1 addresses start with `0x00`.** `0x00` followed by a byte of `0x80` or higher is a Qi (UTXO) address: a QUAI send "succeeds", the balance stays 0. Use `isCyprus1Quai()`.
- **Always set an explicit `gasLimit` on raw provider sends.** Estimate on your own read provider, buffer it (we use x1.3), send with the signer. `safeSend()` does this.
- **Pelagus often returns "missing revert data".** Replay the failing call with `eth_call` on the read provider to get the real reason. `unmaskRevert()` does this.
- **Do not pass `chainId` in wallet requests.** Check `quai_chainId` yourself first (the template's guard does), then send.
- **Batch limits.** Use `batchMaxCount: 20` on `JsonRpcProvider` and share one read provider.

Networks: mainnet chain id 9, zone Cyprus-1, RPC `https://rpc.quai.network/cyprus1`, explorer https://quaiscan.io. Orchard testnet chain 15000, RPC `https://orchard.rpc.quai.network/cyprus1`. Always rehearse on Orchard first.

## Layout

```
template/   the app you copy (Vite, functions/, workers/indexer/, tests)
site/       this project's landing page (static, no build)
```

## Status

0.1.0. Honest caveats: `quais` is on an alpha line (pinned), the demo read is just the block number, and the indexer is a skeleton you must adapt to your contract's events. Deploy and security review are on you.

## License

MIT, Hartii Labs 2026. Built by [Hartii Labs](https://hartiilabs.com).

Built by Hartii Labs. Want it built for you? https://hartiilabs.com/build
