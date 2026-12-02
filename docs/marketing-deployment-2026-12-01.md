# Marketing materials release — 2026-12-01

## Scope

- Added `/marketing/` with 30 model listings and individual STL/OpenSCAD downloads.
- Added the complete ZIP, README, and validation JSON under `/marketing/downloads/`.
- Added links to the home navigation and footer, plus a sitemap entry.
- Promoted only the tested home page, sitemap, and marketing directory. Existing unrelated worktree edits were excluded.

## Dev and isolated test

- Confirmed 30 STL files, 30 OpenSCAD files, and 63 valid download links.
- `unzip -t` reported no archive errors.
- Built the exact candidate with the committed production `Dockerfile` and `Caddyfile` in a temporary context.
- Isolated Caddy returned HTTP 200 for `/`, `/marketing/`, the ZIP, and sample STL/OpenSCAD files.

| Tested file | SHA-256 |
| --- | --- |
| `dist/index.html` | `642e35ba127bf3855e807873475bfbffa5ba310b8361c2e915bac6c7d886aabe` |
| `dist/sitemap.xml` | `b8d7deeb1a2439800dde6424df4fe36135aad5b9208fb4313e1d2e844d23e5bb` |
| `dist/marketing/index.html` | `5e866bdb97af3125f0efde6cb6096a912c3ceca7cbba9b0f191f82522dd15b5a` |
| `dist/marketing/downloads/catecash_30_models.zip` | `5f2e724489e444e62701889b1a0c6f281ab09187e74ec5b03a9ecd85d6765f25` |

## Main

- Confirmed the live home page and sitemap matched the committed baseline before deployment.
- Backed them up to `/opt/catecash/backups/marketing-20261201` on `cincobot-web`.
- Transferred the tested files and rebuilt only the `web` container.
- Confirmed the running container has the tested hashes above.
- Public HTTPS returned HTTP 200 and matching hashes for the home page, marketing page, and ZIP when requested with a browser user agent. Sample STL and OpenSCAD downloads returned HTTP 200.

## Remaining

The downloads are served by the Catecash web container. They have not been uploaded to AWS because the local AWS CLI profiles currently have no credentials and the intended bucket has not been identified. Once AWS access and bucket are available, upload the same files, verify object hashes and public access, and update download links if AWS should be the primary source.
