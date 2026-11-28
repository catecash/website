# Paper wallet bill artwork deployment — 2026-11-28

Target: `catecash.com` on `cincobot-web`. Only `dist/paper-wallet/index.html`, `wallet.css`, and `wallet.js` were released. No Git commit or push was made.

## Dev

- `node --check dist/paper-wallet/wallet.js`: passed.
- `node --test paper-wallet.test.mjs`: 2 tests passed.
- Localhost browser preview: all seven denomination images loaded. Fresh devnet, testnet, and mainnet candidate addresses matched the page title, Print was invoked while that title was set, and Clear restored the original title. The browser's Save as PDF filename suggestion was not observed directly. Private key content was hidden before and after print.
- Each 1, 4, and 16 wallet layout produced one 792 × 612 point landscape Letter PDF, with its sheet starting at the page origin and filling the page. The 4 and 16 wallet cards each loaded the chosen denomination artwork and kept their artwork and QR areas within the card boundaries.
- Sanitized print previews showed the full 10 CATE bill image on every 4 and 16 wallet card, with colored card backgrounds and no white page border or white gutters. All four page corner pixels were colored in both previews.

## Isolated test

- Built with the production `Dockerfile` and `Caddyfile` in a temporary context containing current production public files plus only the three release files. No secret files were included.
- Ran the Caddy candidate on a loopback port on `cincobot-web`, accessed through an SSH tunnel. This was an isolated container, not a separate public test website.
- Repeated the localhost browser checks for all three networks and all print layouts. Served HTML, CSS, and JavaScript hashes matched the candidate. The route returned HTTP 200 with the expected CSP, `Cache-Control: no-transform`, and `X-Frame-Options: DENY`.
- Stopped the test container and removed the temporary build context after live verification.

## Main

Production baseline SHA-256 before deployment:

| File | SHA-256 |
| --- | --- |
| `index.html` | `38c42fa9ff2726e51b14caf3883aaf8d1878da05bbaa34106e0620eea6493f0a` |
| `wallet.css` | `93ea2e98f11151d0c36058193a48b934d034e38b6d355b8d08264084280cd86c` |
| `wallet.js` | `898e249428de4d44e09ca36af48b2f2cd9c6b4e39f8c8cc14ee083523d98a042` |

Deployed SHA-256, verified in the running container and over public HTTPS:

| File | SHA-256 |
| --- | --- |
| `index.html` | `cac605e1671dd043b9fe5fe48a1ee67faed4fc07ea5679b68b6e58e4cafd851b` |
| `wallet.css` | `ee6de12dca7ccfba5ffa35c202700f648541508cb0ab6bb5bd6a784213da7420` |
| `wallet.js` | `7dec70caec01179e33ed90fa716b1a49fc39bb288023976c90a8435241b1dce1` |

The tested image ID was `sha256:689821543a93a6e442f9fdac78cfc37924003fbbc9c87ab33baffa90cbc565ac`. Only the `web` Compose service was recreated. The prior files remain backed up at `/opt/catecash/backups/paperwallet-bill-art.CHgKxz` on the host. The live browser check passed for devnet, testnet, and mainnet candidate, including 1, 4, and 16 wallet PDFs. The public home and paper wallet routes returned HTTP 200 with the expected headers. A physical borderless printer output was not tested.
