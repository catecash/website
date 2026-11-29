# Paper wallet edge guides — 2026-11-28

Target: `https://catecash.com/paper-wallet/` on `cincobot-web` (`2.31.193.179`). Only `dist/paper-wallet/index.html`, `wallet.js`, and `banknote-pdf.mjs` were deployed. No Git commit or push was made.

## Dev

- The client PDF draws solid cut guides from each bill boundary to the top and bottom paper edges, with matching guides from the outer bill corners to the left and right paper edges. Both PDF pages use the same guide positions.
- `node --check` passed for `wallet.js` and `banknote-pdf.mjs`. Both `paper-wallet.test.mjs` tests passed.
- Chrome generated PDFs for devnet, testnet, and the mainnet candidate. Each had two 792 × 612 point pages at 300 DPI. Image pixel checks found all five vertical boundary guides at both paper edges and both horizontal boundary guides at the left and right paper edges, on both PDF pages. The address filename, page title, Clear action, and hidden on-screen key checks passed. A rendered front was inspected visually.

## Isolated test

- The test context at `/opt/catecash/test-paper-wallet-crop-20261128` used the existing production public `dist/`, `Dockerfile`, and `Caddyfile`, overlaid with only the three release files. No server secret entered the image context.
- Built `catecash-web:paper-wallet-crop-test-20261128` and ran it on `127.0.0.1:18082`. After Caddy started, the served file hashes matched the dev bundle. The paper-wallet CSP, `Cache-Control: no-transform`, and `X-Frame-Options: DENY` remained. The three-network browser PDF checks passed through a loopback tunnel. The test container was stopped and removed.

## Main

- Confirmed the prior deployed hashes, then backed up the three replaced files in `/opt/catecash/backups/paperwallet-crop-20261128/`.
- Promoted only the tested files and rebuilt only the web Compose service. The running container and public HTTPS route returned these SHA-256 hashes:

| File | SHA-256 |
| --- | --- |
| `dist/paper-wallet/index.html` | `82fa108dc34bd5f26fc7a473e3dee9f3513e0b4482501702a49d4daa63eedf96` |
| `dist/paper-wallet/wallet.js` | `565468af59a5017f03bb5322323fd0a7d01fd1e5656c7267f20a7425855cdb49` |
| `dist/paper-wallet/banknote-pdf.mjs` | `795f10be537b393b24d09e21e93a2394752ace7d533ae851a49d280aad5356dc` |

- Public homepage and paper-wallet routes returned HTTP 200. The live three-network browser PDF checks passed, including the edge-guide pixel checks. A physical borderless duplex print remains untested, and printer scaling or overspray can affect the physical result.
