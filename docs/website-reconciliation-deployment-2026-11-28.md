# Website reconciliation and Docker context deployment — 2026-11-28

Target: `catecash.com` on `cincobot-web`. GitHub source: `catecash/website` `main`, starting from commit `d2c79f8`.

## Reconciliation

- Reconciled all local website edits with the live public files. The live private-peer status and live cat effect were kept; the local value notice, mining links, paper-wallet print layouts, Codex guide, and prior paper-wallet deployment records were included.
- Before deployment, the candidate `dist/` contained 53 public files. All matched the live host except `dist/index.html` and `dist/catecash.css`, the two files with the new value notice and synchronized embedded/external CSS.
- Replaced the root `.dockerignore` with an allowlist for the two Dockerfiles, `Caddyfile`, `merch-server.mjs`, and `dist/`. Synthetic Docker builds confirmed that `.env` and `faucet/private/testnet.key` are excluded from the context. Both web and merch images built successfully.
- Scanned the 17 staged files and the complete candidate, including ZIP contents, for secret-like filenames and common credential signatures. No findings. The web image history has no build arguments or secret environment variables; its `/srv` contains exactly the 53 public files and no secret-like filenames.

## Dev and isolated test

- `node --check` passed for `dist/main.js` and `dist/paper-wallet/wallet.js`; `node --test paper-wallet.test.mjs` passed both tests from the workspace checkout with the node network contracts available.
- `git diff --check` passed. Homepage embedded CSS matched `dist/catecash.css` byte for byte.
- Built the candidate with the production `Dockerfile` and `Caddyfile` from the isolated worktree, then ran Caddy on `127.0.0.1:18082`. The homepage and paper-wallet routes returned HTTP 200. The wallet route retained its strict CSP, `Cache-Control: no-transform`, and `X-Frame-Options: DENY`.
- Browser checks passed for the mobile value notice, private-peer status, and footer easter egg. Fresh addresses, page titles, print preparation, private-key cleanup, and Clear passed on devnet, testnet, and mainnet candidate for 1, 4, and 16 wallet layouts. Test instrumentation bypassed CSP only in the browser context; the served CSP header was checked separately. The browser Save as PDF filename dialog and physical print output were not inspected. The isolated container was stopped.

SHA-256 of the tested files:

| File | SHA-256 |
| --- | --- |
| `.dockerignore` | `24c190e3aa83ee8ef8164104c656a2c2c2f81a44dcfe7e60d14e91b68da2ca60` |
| `dist/index.html` | `806392560e1d7e789fe6806756d68e47e527dfcf482b5574993742f0220ed732` |
| `dist/catecash.css` | `dec23aa038297c36f5efcccb9f700981a8ffc49438b3d3297412651f2992168e` |
| `dist/paper-wallet/index.html` | `cac605e1671dd043b9fe5fe48a1ee67faed4fc07ea5679b68b6e58e4cafd851b` |
| `dist/paper-wallet/wallet.css` | `ee6de12dca7ccfba5ffa35c202700f648541508cb0ab6bb5bd6a784213da7420` |
| `dist/paper-wallet/wallet.js` | `7dec70caec01179e33ed90fa716b1a49fc39bb288023976c90a8435241b1dce1` |

## Main

- Rechecked the unchanged production baseline and matched all 53 live public-file hashes before writing. The baseline homepage hash was `090431630eeef17df065055aba012ba753d4dba453284eaf7a07900cd054777e`; stylesheet `4f627cdd9230180cc1599118378cdb7b8efb867a76c5ea1b73689e907103b714`; old `.dockerignore` `d49ca36b8e502b9c3b933817fb84e722bc52904afd537a50d3c19bd1372b272b`.
- Deployed an inspected 54-entry archive containing only `.dockerignore` and the 53 public `dist/` files. The archive SHA-256 was `b2b5ebfda444a105f7b6be1fb73be90db8ab15a0267fc7e40bde93ac2df314df`. Backed up the old site under `/opt/catecash/backups/reconcile-20261128-203843` and rebuilt only the `web` Compose service.
- Verified all 54 host-file hashes and all 53 running-container `/srv` hashes against the tested manifest. The running image ID was `sha256:824b57b335a98495b6e2e73f228c5ff8a9aea0561fcfacd2b95a060c42565eff`. The container has no secret-like file names in `/srv` and no credential environment variables.
- Public `https://catecash.com/` and `https://www.catecash.com/` returned HTTP 200. The public homepage and paper wallet matched the tested hashes, and a mobile browser check passed for the notice, private-peer status, easter egg, and paper-wallet default hidden-key state.
- Cloudflare still served the prior stylesheet at the unreferenced `/catecash.css` URL (`Cache-Control: max-age=14400`, cache HIT). The homepage embeds the tested new CSS, and `/catecash.css?v=reconcile-20261128` returned the tested new stylesheet (cache MISS). The unversioned asset should refresh when that cache entry expires.

## Docker ignore follow-up

- Added explicit exclusions for `.env` files, private-key file extensions, and `secrets/` or `private/` directories even inside `dist/`. The final `.dockerignore` SHA-256 is `733cb76b6c3c6faa57a7b46b832d42591ee4327eb8676e2d5ab634e8925ca087`.
- Synthetic build attempts confirmed `dist/.env`, `dist/secret.key`, and `dist/private/testnet.key` are excluded. Rebuilt both the web and merch images from the real checkout; the web image still contained exactly 53 public files, with unchanged homepage and stylesheet hashes and no secret-like filenames.
- Deployed only `.dockerignore` to the host after checking its prior hash. The former rule is backed up at `/opt/catecash/backups/dockerignore-hardened-20261128-204200/`. The web service remained healthy with the unchanged tested homepage hash.
- Audited the running web and merch containers: neither has direct credential environment variables; the merch container has five read-only secret mounts. The host secret files are mode `0400` and are excluded from the Docker build context.
