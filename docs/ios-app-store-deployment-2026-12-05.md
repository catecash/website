# iOS App Store homepage announcement — 2026-12-05

Target: `https://catecash.com/` on `cincobot-web` (`2.31.193.179`). No GitHub commit or push was made.

The homepage now links to the user-supplied App Store URL, the public `catecash/zingo-mobile` repository, and the Catecash Bluesky profile. No US-only availability note was added. The existing mainnet and holder-rewards announcement was preserved.

## Release bundle and checks

- Only the public `dist/index.html` file was transferred. The candidate was prepared from the current live homepage because the local `main` checkout is behind its remote and differs substantially from production. The local homepage also has the same new callout, while unrelated local edits remain untouched.
- Production baseline SHA-256: `926485e908df2a606ac551c50838326f05b72327d00a7d72bebe35faf7e28284`.
- Released homepage SHA-256: `3ba2142e9159394990b76fdb6a907e5f5e3678af3b4efb39f423b97dfe511941`.
- The source diff passed `git diff --check`. The App Store URL returned HTTP 200, the GitHub repository returned HTTP 200 without authentication, and Bluesky's public actor search returned `catecash.bsky.social` with a profile linking to `catecash.com`.
- Built an isolated Caddy image with the production Dockerfile and the live Caddyfile. Inside the test container, `http://127.0.0.1/` returned HTTP 200 with `nosniff` and the served homepage hash matched the candidate. All three links were present. The isolated test container was stopped after verification.

## Main

- Rechecked the production homepage baseline before writing and backed it up at `/opt/catecash/backups/appstore-20261205/index.html`.
- Transferred only the tested homepage and rebuilt only the `web` Compose service. The running `catecash-web-1` container held the released SHA-256.
- Public `https://catecash.com/` returned HTTP 200 with `nosniff` and contained each of the three links exactly once.
