# Footer easter egg deployment — 2026-11-28

The homepage footer now has a native `details` disclosure labeled “Curious cat?” that reveals `4kShvfhLCUbNHbiG1PoYyi5e318jrUBtj3HSxqtRpump`.

## Dev

- GitHub source commit: `4a96e73f1df1d6206a7c930dc532944ad610dac0` on `catecash/website` `main`.
- The source commit changes only `dist/index.html` and `dist/catecash.css`. `git diff --check` passed. The footer markup and embedded/external CSS were checked for consistency.
- Source SHA-256: `dist/index.html` `f92c670bda420db3d1f03fc91c1e612621e028471d23e2ca27cdf4a231cd3c64`; `dist/catecash.css` `4f627cdd9230180cc1599118378cdb7b8efb867a76c5ea1b73689e907103b714`.

## Test

- The production homepage had existing changes absent from GitHub. Its baseline SHA-256 was `2ddbf680a16d8af95f868c793b57746c3cb1c4f07953360acbed3887d43c7b5c`. The production stylesheet matched the Git baseline: `e01c0269fb9c16e0c953357c766a578de98bf3c29e5b2204642f4198f5bda83b`.
- Applied the same footer and CSS change to the production homepage baseline in an isolated temporary build context. No workspace secrets were included. Built with the production `Dockerfile` and `Caddyfile` and ran Caddy on `127.0.0.1:18081`.
- The isolated container returned HTTP 200 with the expected headers. Served SHA-256: homepage `090431630eeef17df065055aba012ba753d4dba453284eaf7a07900cd054777e`; stylesheet `4f627cdd9230180cc1599118378cdb7b8efb867a76c5ea1b73689e907103b714`.
- Browser checks passed at 1280px and 390px: the string was hidden before opening the disclosure, visible afterward, and wrapped within the mobile viewport. The test container was stopped.

## Main

- Target: `catecash.com` on `cincobot-web` (`2.31.193.179`). Rechecked the production baseline and running container hashes before deployment. Backed up both replaced files under `/opt/catecash/backups/easter-egg-20261128-202252/`.
- Transferred only the two tested files, rebuilt only the `web` Compose service, and confirmed the host files and running container matched the test hashes.
- Public `https://catecash.com/` and `https://www.catecash.com/` returned HTTP 200. The public homepage and stylesheet matched the test hashes; the mobile browser disclosure check passed over public HTTPS.
- Existing production homepage differences from the GitHub source remain. They were preserved in deployment and were not included in the easter egg commit.
