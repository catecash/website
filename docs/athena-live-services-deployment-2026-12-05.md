# Athena Live services website promotion — 2026-12-05

## Scope

Promoted only `/dist/index.html` and `/dist/catecash.css` to `catecash.com` on `cincobot-web` (`2.31.193.179`). The candidate started from the production copies of those files, then added the Athena Live services section, its matching embedded and standalone CSS, and a footer link. Unrelated uncommitted checkout changes were excluded. The web service alone was rebuilt; the merch service was not restarted.

## Dev and test

- Baseline production SHA-256: `index.html` `3ba2142e9159394990b76fdb6a907e5f5e3678af3b4efb39f423b97dfe511941`; `catecash.css` `b871501107001278d3984a2d57b61527012071e4e25cbb20f2ff25a96ce9020b`.
- Candidate SHA-256: `index.html` `3c9719987353071d984eb229ee02b2067874e84bd52c2dcaf71d0ec5a12c22c6`; `catecash.css` `d5d587856033551fd0c4d714c3342320ac89c34ad0bc312017f9eef088656df4`.
- Local Caddy preview: served hashes matched the candidate. Chromium at 1440 px and 390 px showed all four service cards, a working `#contact` CTA, and no horizontal overflow.
- Isolated Docker test: built the candidate with the production `Dockerfile` and `Caddyfile` in a temporary context containing only those files and the two public assets. Loopback Caddy returned matching hashes, HTTP 200, and `X-Content-Type-Options: nosniff`. Chromium repeated the desktop and mobile checks. The test container was stopped.

## Main

- Confirmed the baseline production hashes again immediately before promotion. Backups are in `/opt/catecash/.athena-live-20261205/` as `index.html.before` and `catecash.css.before`.
- Installed the tested files and rebuilt only the Compose `web` service. Both files inside the running container matched the candidate hashes.
- Public `https://catecash.com/` and `/catecash.css` returned HTTP 200 with the expected content and `nosniff` header. Cloudflare adds one analytics script to public HTML; removing that edge-injected line yields a byte-for-byte match with the tested candidate. Public CSS matches byte for byte.
- Chromium verified the public services section, CTA to `#contact`, and absence of horizontal overflow at 1440 px and 390 px.

The local checkout still contains other uncommitted work and is not a byte-for-byte copy of the deployed production baseline. Future releases should reconcile that drift before using a full-tree deployment.
