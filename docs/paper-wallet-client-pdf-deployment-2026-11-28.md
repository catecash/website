# Paper wallet client PDF deployment — 2026-11-28

Target: `https://catecash.com/paper-wallet/` on `cincobot-web` (`2.31.193.179`). The release changed only the public paper-wallet HTML, CSS, JavaScript, and new `banknote-pdf.mjs`. The site's other public files came from the running production bundle. No Git commit or push was made.

## Dev

- The US Currency Education Program gives current US notes as 6.14 × 2.61 inches. Four notes at that size fit on one landscape US Letter page when rotated 90 degrees. The generated PDF has one page of fronts and one page of matching backs.
- `node --check` passed for `wallet.js` and `banknote-pdf.mjs`. `node --test paper-wallet.test.mjs` passed both tests.
- Chrome generated PDFs locally for devnet, testnet, and the mainnet candidate. Each PDF had two 792 × 612 point pages, one image per page, and a filename matching the generated address. The public address matched the page title, the on-screen private key stayed hidden, and Clear restored the original title.
- A rendered front and back were inspected. The front artwork and back QR codes and keys appeared in all four positions. A physical duplex print and QR scan were not performed.

## Isolated test

- Copied the existing production `dist/`, `Dockerfile`, and `Caddyfile` into `/opt/catecash/test-paper-wallet-pdf-20261128`, then overlaid only the four release files. The context contained public website files only. No host secrets or unrelated local changes entered the image.
- Built `catecash-web:paper-wallet-test-20261128` and ran Caddy on `127.0.0.1:18082`. The paper-wallet HTML, CSS, wallet script, and PDF module returned HTTP 200, and the page retained its CSP, `Cache-Control: no-transform`, and `X-Frame-Options: DENY`.
- The isolated container's file hashes matched the dev bundle. The three-network Chrome checks above passed through a loopback tunnel. The test container was stopped and removed.

## Main

- Confirmed the previous production hashes before writing. Backed up the replaced HTML, CSS, and script in `/opt/catecash/backups/paperwallet-pdf-20261128/`.
- Promoted only the four tested files and rebuilt only the `web` Compose service. The running container and public HTTPS route served these SHA-256 hashes:

| File | SHA-256 |
| --- | --- |
| `dist/paper-wallet/index.html` | `fb24b08ab1b29f021b63f6d2ba20ba95543794b2376951d7c51b20d0ae8a43a1` |
| `dist/paper-wallet/wallet.css` | `48a86c83a8fb83dd2b0d2c949cfe2c5072fe355a50e1cd93d179179d7853e702` |
| `dist/paper-wallet/wallet.js` | `28d8bd83cdfc94092ce02f9553b1f7be443ef5519b5a7d26318dbb49e91895b8` |
| `dist/paper-wallet/banknote-pdf.mjs` | `b0d64da5d06b12acb11ee47d4ced195d069b5b2118e7b94b28607725af82ede3` |

- The public homepage and paper-wallet route returned HTTP 200. The live paper-wallet retained its security headers, and the three-network Chrome PDF checks passed. The website's `README.md` was updated locally but was not part of the deployed bundle.

The PDF is created in the browser. Print it double-sided on US Letter at 100% scale. Physical paper size and front/back registration still depend on the printer and its duplex settings.
