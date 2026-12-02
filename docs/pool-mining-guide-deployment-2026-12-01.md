# Pool mining guide release, 2026-12-01

Published question-and-answer guides to miner downloads, mainnet pool setup, payout terms, a local devnet pool rehearsal, and public pool launch requirements. The mining page links to a plain-text export of its nine Codex prompts.

## Dev and isolated test

- The official Mac source ZIP returned HTTP 200. The live pool reported readiness and payouts enabled. Payout terms came from the existing production guide.
- Checked the mining and pool pages, operator anchor, and prompt download in Chrome at 1440, 390, and 320 px, first on a local preview and then in an isolated Caddy container built from the public production baseline. All nine pool unit tests passed. The operator rehearsal was documented from the source CLI and was not run with a second GPU worker.
- The isolated Caddy responses matched the approved file hashes and retained the content type and security headers.

| Promoted file | SHA-256 |
| --- | --- |
| `dist/mine/index.html` | `5c9c1f03a2d1e9789e31b5539e163796b4173db94d90dc6f290cd0cf01fc04e5` |
| `dist/pool/index.html` | `d3541b2272487b2b208748489b9822b5dd214c3d01a8c87a73a4ac3ed0233e89` |
| `dist/mine/catecash-mining-prompts.txt` | `0aff3544c00b742a22a0fd81eae131d0d812721ef4143bd346ab05e19e98fa26` |

## Production

- Confirmed the web host and running-container baseline. Backed up the original two pages under `/opt/catecash/backups/pool-guide-20261201-IvNLhBCC/prior/`.
- Promoted only the two pages and the new text download through the `web` Compose service.
- Verified the running container hashes, public HTTPS hashes on both hostnames, and the live browser flow at all three viewport widths.
