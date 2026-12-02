# Pool status pages, 2026-12-01

Target: `catecash.com` on `cincobot-web` (`2.31.193.179`). Only
`dist/pool/index.html` and `dist/mine/index.html` were promoted. The site
explains the proportional and PPLNS plans, future join steps, and the closed
public status. It publishes no pool URL.

## Dev and isolated test

- Pool page source SHA-256: `8591de83a271eaef68e64a82dc302ef75e8774f632693f05d374c3450213ae29`.
- Mining page source SHA-256: `1d46a710eb62f075cc2d5a4fd24c59f5262515b29498a6ea6df6410c9de8f4c0`.
- `git diff --check` passed. The isolated test bundle used `Dockerfile`,
  `Caddyfile`, and `dist/` from Git HEAD, with only those two pages replaced.
  This excluded unrelated working-tree changes.
- Built `catecash-pool-site-test:local` with the production Dockerfile, served
  it on loopback port 18395, and confirmed HTTP 200 and exact source hashes
  for both routes. The test container was stopped afterward. There was no
  separate remote test website.

## Main promotion

- Production host and running container baseline matched Git HEAD: pool page
  `145da949b1aaa1b39e1e818c264a14c347e4d79bd7e8b6781188675fe26b3c1d`,
  mining page `715dcda67eb49dd38357834ead33e81b48e370b9677e9c115ffe95e345a9f537`.
- Backed up the two files under
  `/opt/catecash/backups/pool-pages-20261201-221314/`.
- Copied only the tested pages and rebuilt only the `web` Compose service.
  Both files in the rebuilt container and its loopback HTTP responses matched
  the source hashes above.
- Public `https://catecash.com/pool/` and `/mine/` returned HTTP 200 and the
  same hashes. The pool response included HTML content type,
  `Referrer-Policy: strict-origin-when-cross-origin`, and
  `X-Content-Type-Options: nosniff`.

The public pool remains closed because the coordinator has no payout engine.

## HTTPS status link follow-up

After `pool.catecash.com` resolved directly to miner-1 and its status-only
HTTPS proxy passed certificate validation, the pool page was updated to link
to `https://pool.catecash.com/v1/status`. The link explicitly says it is not a
mining connection URL. Only `dist/pool/index.html` changed in this promotion.

- Tested page SHA-256: `f524bc18353db9042dcfa3a93589da041be3fd49068b97d0077524daa3fd1f2f`.
- The isolated bundle used the production Caddyfile hash
  `8735b4408c89a9e2d1296f43b9e8825e9bf02a2763ddb6872389776d09ea23df`.
  The Caddy test container returned HTTP 200 and the exact page hash.
- Live baseline was the previous page hash
  `8591de83a271eaef68e64a82dc302ef75e8774f632693f05d374c3450213ae29`.
  It was backed up under
  `/opt/catecash/backups/pool-https-status-20261201-015840/`.
- Only the tested page was copied; only the `web` service was rebuilt. The
  rebuilt container, loopback response, and public `https://catecash.com/pool/`
  response matched the tested hash. The public pool status API returned
  `ready: false`, `payouts_enabled: false`; its job route returned HTTP 503.

## Mac connection instructions follow-up

The pool page now gives the Mac app's exact Pool mode fields, the reserved base
URL `https://pool.catecash.com`, and the Test Pool / Start Mining sequence. It
explains that `/v1/status` is a status endpoint and that no RPC cookie is used
in Pool mode. Both reward plans and the reserved URL remain marked closed.

- Dev page SHA-256: `b8bad2ee235b6e606bb30626412ac5c85c7dcf8f3b215254f9750c576d6d40df`.
  `git diff --check` passed. The bundle used `Dockerfile` and `dist/` from Git
  HEAD, the production Caddyfile (SHA-256
  `8735b4408c89a9e2d1296f43b9e8825e9bf02a2763ddb6872389776d09ea23df`),
  and only the candidate pool page. No secret file entered the build context.
- The isolated Docker Caddy container served `/pool/` over loopback with HTTP
  200, HTML content type, `X-Content-Type-Options: nosniff`, and the exact page
  hash above. The container was stopped after the test. There was no separate
  remote test website.
- Before main promotion, the production file and running container both matched
  the prior hash `f524bc18353db9042dcfa3a93589da041be3fd49068b97d0077524daa3fd1f2f`.
  The prior page is backed up at
  `/opt/catecash/backups/pool-join-20261201/index.html`.
- Only the tested page was transferred; only the `web` Compose service was
  rebuilt. The running container, host loopback response, and public HTTPS
  response all matched the candidate hash. The public page returned HTTP 200.
  The pool API still reported `ready: false` and `payouts_enabled: false`.
