# Paper wallet QR sheet deployment — 2026-12-03

Target: `https://catecash.com/paper-wallet/` on `cincobot-web` (`2.31.193.179`). Repository: `catecash/website`, local branch `main`. No GitHub push was part of this release.

## Release bundle

Only these three public files were promoted. The unrelated local change to `docs/project-plan.md` was excluded.

| File | SHA-256 |
| --- | --- |
| `dist/paper-wallet/index.html` | `1702f01b2bf6df0f3581427aadc0c6c08a231fbbfa8601d094c320bc6dcb7042` |
| `dist/paper-wallet/wallet.css` | `b9343884fc55944821de0262613cc379b62e151902f6aef9574a7cbd33281228` |
| `dist/paper-wallet/wallet.js` | `ef34202c3c049071bcdc80299e5b98173f6a602ff7393d386dc93dbd5179a86d` |

## Dev and isolated test

- `node --check dist/paper-wallet/wallet.js`, `node --test paper-wallet.test.mjs`, and `git diff --check` passed.
- Generated 15 distinct transparent address/WIF pairs and encoded both values as QR codes using the bundled generator. Both QR boxes are set to `25.4mm × 25.4mm`, including their quiet zones.
- Built an isolated Caddy image from a temporary bundle containing the production Dockerfile, Caddyfile, and `dist/`. The container served the three files at the hashes above and returned HTTP 200 with `connect-src 'none'`, same-origin scripts, and `Cache-Control: no-transform`.
- In the isolated browser page, devnet, testnet, and mainnet candidate generation each produced an address matching the page title, enabled printing, and left the private preview covered. Clear restored the title and disabled printing.
- Rendered a synthetic 15-card print fixture with the release CSS in Chrome. It produced one US Letter landscape PDF page with a 3 × 5 grid and 1-inch QR boxes. A physical printer and QR scan were not tested. The browser print dialog prevented automated inspection of the suggested PDF filename.
- Stopped the isolated test container after verification.

## Main

- Confirmed the public and host baseline hashes matched before writing. Backed up the previous three files in `/opt/catecash/backups/paper-wallet-qr-sheet-20261203.tar.gz` with mode `0600`.
- Transferred only the three tested files. Rebuilt only the `web` Compose service; the running container hashes matched the test bundle.
- Public homepage and paper-wallet page returned HTTP 200. The live page's versioned assets (`wallet.css?v=31`, `wallet.js?v=27`) matched the tested hashes. Unversioned asset URLs initially returned cached older files, but the page references the new versioned URLs.
- In the live browser page, the QR sheet option appeared, the private-key warning was visible, the updated CSS loaded, key generation enabled printing, and Clear removed the private text and QR from the preview. No private key values were recorded in these notes.

The QR-sheet path generates and encodes keys in the browser. It contains no fetch, beacon, WebSocket, storage, or analytics call; the route CSP also sets `connect-src 'none'`. Printed private keys remain sensitive and must be kept offline.
