# Paper wallet edge print deployment — 2026-11-28

Target: `catecash.com` on `cincobot-web`. The release changed only `dist/paper-wallet/index.html` and `dist/paper-wallet/wallet.css`. The production wallet script already matched the locally tested script and was not transferred. No Git commit or push was made.

## Dev

- `node --check dist/paper-wallet/wallet.js`: passed.
- `node --test paper-wallet.test.mjs`: 2 tests passed.
- Localhost browser preview: generated fresh addresses on devnet, testnet, and mainnet candidate; the page title matched each public address, Print was invoked while that title was set, Clear restored the original title, and the private key was hidden before and after print. The browser's Save as PDF filename suggestion was not observed directly.
- Print output: 1, 4, and 16 wallet layouts each produced one landscape US Letter PDF (792 × 612 points), with the printed sheet at page origin and full page dimensions.

## Isolated test

- Built the production `Dockerfile` and `Caddyfile` in a temporary context containing the current production public `dist/` plus only the two release files. No secret files were included.
- Ran the candidate Caddy image on a loopback port on `cincobot-web`, accessed through an SSH tunnel. This was an isolated container, not a separate public test website.
- Repeated the browser checks above for all three networks and all three layouts. The HTML, CSS, and unchanged JavaScript hashes served by the container matched the candidate files. The paper wallet route returned HTTP 200 with its expected CSP, `Cache-Control: no-transform`, and `X-Frame-Options: DENY`.
- Stopped the test container and removed its temporary build context after production verification.

## Main

Production baseline SHA-256 before deployment:

| File | SHA-256 |
| --- | --- |
| `index.html` | `0499eeaa1cd0ba5691e099aa8d07792363599e00f3759a7d9c42253159bff29f` |
| `wallet.css` | `08b29a91f27429bc4b316650c6a01b47b0b661853494fd7fe8186be229e9d060` |
| `wallet.js` | `898e249428de4d44e09ca36af48b2f2cd9c6b4e39f8c8cc14ee083523d98a042` |

Deployed SHA-256, verified in the running container and over public HTTPS:

| File | SHA-256 |
| --- | --- |
| `index.html` | `38c42fa9ff2726e51b14caf3883aaf8d1878da05bbaa34106e0620eea6493f0a` |
| `wallet.css` | `93ea2e98f11151d0c36058193a48b934d034e38b6d355b8d08264084280cd86c` |
| `wallet.js` (unchanged) | `898e249428de4d44e09ca36af48b2f2cd9c6b4e39f8c8cc14ee083523d98a042` |

The tested image ID was `sha256:236be2b8ab23d1e783837ea7710af3591ca798c46b32347235f51239b9591090`. Only the `web` Compose service was recreated. The prior HTML and CSS remain backed up at `/opt/catecash/backups/paperwallet-edgeprint.MDebXW` on the host. The live browser check passed for devnet, testnet, and mainnet candidate, including the 1, 4, and 16 wallet print layouts. The live route returned HTTP 200 and retained its expected security headers.
