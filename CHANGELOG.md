# Changelog

## 0.1.1

- Mascot: moss-covered stone camel mark (`assets/camel.svg`, site favicon and header mark).
- Soft link to https://hartiilabs.com/build in the site footer and README.
- README rewritten for any web3 dev (Quai as showcase), live demo link https://kit.hartii.org, footer links to the GitHub repo.
- Added `.gitattributes` (`* text=auto eol=lf`).
- Site: `app.js` checksums the Pelagus address (inline EIP-55 keccak) before any RPC call.
## 0.1.0

- Initial release: Vite + vanilla JS template, Pages Functions with `caches.default`, cron indexer Worker skeleton (D1 cursor, bounded windows, backoff), CSP headers, landing page in `site/`.
