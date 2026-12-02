# Homepage navigation release — 2026-12-01

The homepage header now shows About, Start mining, Wallets, and More. More holds the seven secondary links. The mobile menu retains all ten destinations, and keyboard users can dismiss the dropdown with Escape.

## Dev and test

- JavaScript syntax and `git diff --check` passed. Embedded homepage CSS and standalone CSS matched.
- Checked 1440, 768, 390, and 320 px viewports in Chrome on a local preview and an isolated Caddy container. Checked keyboard opening, Escape, focus restoration, link navigation, mobile dismissal, and the mobile no-JavaScript fallback.
- The isolated image used the production Dockerfile, Caddyfile, and public files. The production homepage omitted the checkout's Catedenity link, so the test and the promotion preserved the production copy and applied only the navigation changes.

| Promoted file | SHA-256 |
| --- | --- |
| `dist/index.html` | `640101a1bd0f4a5c1593c9692c630ad1560fd2479589f78c02e4d75b7ab85208` |
| `dist/catecash.css` | `cdc9bd6e55492eea5a480d647a982bdfa71c1fc7fbc6865f6a1643098120821c` |
| `dist/main.js` | `7307763e194e0a9757c8efaae7a31a8d9def8d4d54953dee3db83ec8c3a523d8` |

## Production

- Verified the host and running-container baseline. Backed up the three prior files under `/opt/catecash/backups/nav-20261201-iVK1MXBc/prior/`.
- Copied the three tested files to the production installation and rebuilt only the `web` Compose service.
- The running container and public HTTPS responses on both hostnames matched the tested hashes. The browser checks also passed against `https://catecash.com/`.

## Follow-up: icon-only header

- The live homepage had reverted to the ten-link header while its stylesheet and script still matched the earlier release. Applied the follow-up to the current live HTML to preserve its newer pool content.
- The header now contains three accessible icons for Help and support, GitHub, and X. The footer carries all of the original destinations. Mining, pool, swap, wallet, repositories, and marketing also have contextual homepage links.
- Verified the local preview and the exact production-based bundle in an isolated Caddy container on the web host over a loopback SSH tunnel. Chrome checks passed at 1440, 768, 390, and 320 px, including keyboard Help navigation and the no-JavaScript layout. Stopped the test container before promoting.
- Backed up the three prior files under `/opt/catecash/backups/nav-icons-20261201-idqo3ueh/` and rebuilt only `web`. The running container and both public HTTPS hostnames matched the hashes below. The live browser checks passed, and the mining and pool guides retained their existing hashes.

| Promoted file | SHA-256 |
| --- | --- |
| `dist/index.html` | `d0afa6ada8ee2feb9234b02bb6a64def8bf35e7d0bd180667d1f32eafc22a2f4` |
| `dist/catecash.css` | `b871501107001278d3984a2d57b61527012071e4e25cbb20f2ff25a96ce9020b` |
| `dist/main.js` | `b17daad6685db88409728f46daf4542c4564eef2d71b4308ab949e05a209fecd` |
