# Repository directory release — 2026-11-30

Target: `https://catecash.com/repositories/` on `cincobot-web` (`2.31.193.179`). Source commit: `0e13d14` in `catecash/website` `main`.

## Scope

The release changed only `dist/index.html`, `dist/agents/index.html`, `dist/llms.txt`, `dist/sitemap.xml`, `dist/repositories/index.html`, and `dist/repositories/index.json`. The directory describes 20 distinct GitHub repositories checked out in the workspace, including upstream references and one independent operator app. Pre-existing uncommitted paper-wallet and README changes were excluded.

## Dev and test

- Validated that the JSON index has 20 unique URLs and exactly matches the workspace's source Git remotes plus `catecash/website`.
- Local HTTP preview returned the new page, JSON, and stylesheet with HTTP 200.
- Built the committed `0e13d14` tree in an isolated worktree with the production Dockerfile and Caddyfile. A loopback Caddy container returned all six release files byte-for-byte. Confirmed the image has no `.env` or `secrets` path.
- The six-file promotion archive had SHA-256 `c1b124ebf2acec37bcfa6185da9d31b25cd1da1a767b2db8caeb30183e93e678`.

| File | Dev, test, and running-container SHA-256 |
| --- | --- |
| `dist/index.html` | `d4ce55cf861756f791a5b05cdf082ed8a4a128fb10005a9970e9b053cb2ac336` |
| `dist/agents/index.html` | `9d5fdf15e7cdff49376f622a2048630b9d583895a1734e085f141bb861d67365` |
| `dist/llms.txt` | `33a829b40f3608cc649f33aa1be9c2cfcad295368943f668496ad57b04eaf487` |
| `dist/sitemap.xml` | `8231b5d92244ad571b0771b7851f62615e9cd2644dd86a9d80185aace135bf76` |
| `dist/repositories/index.html` | `40522f3bed97446dbaf818081a0ab01ddd7c55fe6bae31d0b68de77bee8ee80a` |
| `dist/repositories/index.json` | `9aa87a4887a98f2bf353883ac9a7e9c260ff3bc759dfa558b8b1708b92c75713` |

## Main

The four replaced files on the host matched the exact pre-release `HEAD^` hashes, and the new page was absent. Backed them up to `/opt/catecash/backups/repositories-0e13d14-20261130-184638`. Transferred and extracted only the six tested files, then rebuilt only the `web` Compose service. All six running-container hashes matched the table. Public HTTPS returned 200 for the directory, JSON, `llms.txt`, sitemap, and home page; the JSON contained 20 records and the home page linked to the directory.

Cloudflare adds its Insights beacon script to public HTML, so public HTML byte hashes differ from the origin. The origin container hashes match the tested files, and the public HTML differs only by that script insertion.
