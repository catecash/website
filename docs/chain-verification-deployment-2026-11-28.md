# Chain and token verification release — 2026-11-28

## Scope

Published `/verify/` with native Catecash chain names, genesis hashes, the last pinned mined-block checkpoint for mainnet, testnet, and devnet, and the separate Solana Catecoin mint and Mainnet Beta identity. The full checkpoint lists are byte-for-byte copies of the Zebra source files. The page checks each network's live chain, genesis, pinned checkpoint, and linked recent blocks through exact-path, same-origin Caddy proxy routes. The homepage, sitemap, and `llms.txt` link to the page.

## Dev

- Reconciled `website/main` with `origin/main` at `233d89de3e5de09c6573473b021f0b8c87daa63e`; production baseline matched the four tracked files being replaced.
- Compared all three published checkpoint lists byte for byte with `source/catecash-zebra/zebra-chain/src/parameters/network/`.
- `node --check dist/verify/verify.js` and `git diff --check` passed. No credential files were found in `dist/`; the release archive contains only the nine files listed below.

## Test

- Built the approved bundle with the production Dockerfile and Caddyfile, ran Caddy on loopback port 18084, and validated its configuration.
- All static files and live proxy endpoints returned 200. The browser reported `match` for mainnet, testnet, and devnet.
- Browser interception of a wrong mainnet checkpoint produced `mismatch`; a 503 testnet status produced `warning`; devnet still matched. The 390px mobile page had no horizontal overflow.
- The tested container hashes matched the dev bundle exactly. The isolated test container was stopped.

## Main

- Host: `cincobot-web` (`2.31.193.179`), website: `https://catecash.com`, container: `catecash-web-1`.
- Verified the production baseline and archived the previous Caddyfile, homepage, sitemap, and `llms.txt` at `/opt/catecash/backups/verify-20261128-2315/prior-files.tar`.
- Transferred only the tested files and rebuilt only the `web` service. The running container hashes match the tested bundle.
- Public HTTPS returned 200 for `/`, `/verify/`, its script, checkpoint list, and the live status, checkpoint, and recent-block routes. A public browser check showed `match` for all three networks and confirmed the homepage link.

| Promoted file | SHA-256 |
| --- | --- |
| `Caddyfile` | `8735b4408c89a9e2d1296f43b9e8825e9bf02a2763ddb6872389776d09ea23df` |
| `dist/index.html` | `c8ef51feca83b24a85eeb15a444a94b0d3a7a33b70f1b119c3e329b74a0711fa` |
| `dist/llms.txt` | `f6a4aa44e99d2166518a05ded366e5750ea73525a47d761f1a5b38a8a70e7514` |
| `dist/sitemap.xml` | `028b043315035bb62ea05df0b9db806edd90d7409e22f7f73cf0ebc6478f55eb` |
| `dist/verify/index.html` | `19698697b354d7f113aeb5b545e4c687b4e8fd2e7122fad22c2ecd0692ca33fd` |
| `dist/verify/verify.js` | `dffefd0a2f0c621ddf7ebc9a35f8a9fbc2fc1e67bf9628884d70a906aa656460` |
| `dist/verify/catecash-mainnet-checkpoints.txt` | `8aa063e0d7fee1ae290a20d6142c4752f719c04c53ca856b2ba0588ffa68095a` |
| `dist/verify/catecash-testnet-checkpoints.txt` | `142578e7d9acc7dbe9611d6aec972d36822e73469358ac090c75400020545a65` |
| `dist/verify/catecash-devnet-checkpoints.txt` | `b7ddfc90aad3d6be0397706c2d07543d6948bb870c6f1ab336bcaee3d0fc7d93` |

The live result depends on the public explorers. If a source becomes unavailable or reports a differing identity, the page does not show a match.
