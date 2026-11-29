# Swap information page release — 2026-11-29

Target: `https://catecash.com/swap/` on `cincobot-web` (`2.31.193.179`). The release added a page explaining the planned fixed 1 native CATE : 100 Solana Catecoin swap, publishing the pinned Catecoin mint, and stating that new Mainnet orders are disabled. The homepage and sitemap link to the page. No price service or chart was deployed.

## Dev

- Checked the swap rate and Mainnet asset status against `source/catecash-chrome-wallet/src/solana-order.js` and the wallet Trade UI; checked the mint against the existing `/verify/` page.
- Validated the page content, local links, sitemap XML, and `git diff --check`.
- Previewed `/swap/` locally in Chromium at 1280px and 390px widths. The token address appeared once and neither viewport had horizontal overflow.

## Test

- Built the public `dist/` bundle with the production `Dockerfile` and `Caddyfile` in an isolated temporary directory. The temporary context contained no secrets. Stopped the test container after verification.
- `/`, `/swap/`, and `/sitemap.xml` returned HTTP 200 with `X-Content-Type-Options: nosniff`. The served bytes matched the local files.

| File | SHA-256 |
| --- | --- |
| `dist/index.html` | `786441d1b71b7da012e3c52e54d02a6f1384c43b0281105133a9ab344f2180a4` |
| `dist/swap/index.html` | `5b1c16d3067d99177ecd6abf89b62a0f4a9ba45ff64cee924c9a9f8ebf374ef6` |
| `dist/sitemap.xml` | `0f8ae11476d2ec0b0107ed84598a1af6f946fe44f72d466a986a9260bc9a0e77` |

## Main

- Confirmed the host homepage and sitemap matched the prior Git baseline, the swap page was absent, and the host Dockerfile, Caddyfile, and `.dockerignore` matched local source. The `.dockerignore` excludes secrets from the image build context.
- Backed up replaced files at `/opt/catecash/backups/swap-20261129-092356`. Transferred only the three tested public files and rebuilt only the `web` Compose service.
- The running `catecash-web-1` container held all three tested file hashes. Both `catecash.com` and `www.catecash.com` returned HTTP 200 for `/`, `/swap/`, and `/sitemap.xml`. The sitemap bytes matched exactly. Cloudflare injected its analytics script into the two public HTML responses; that is the sole difference from the container bytes. The published page contains the pinned mint and the homepage contains the swap link.
