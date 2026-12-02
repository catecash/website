# Public pool website promotion, 2026-12-01 Pacific

Target: `catecash.com` on `cincobot-web` (`2.31.193.179`). The pool itself
runs separately on miner-1. The public pool status and both job plans were
verified ready before the website announced connection settings.

## Dev and isolated test

The release changes only `dist/index.html`, `dist/agents/index.html`,
`dist/mine/index.html`, `dist/pool/index.html`, and `dist/llms.txt`. HTML was
parsed locally, the homepage JSON-LD parsed as JSON, and `git diff --check`
passed. The exact `Dockerfile`, `Caddyfile`, and `dist/` tree were staged in a
temporary directory and built as a candidate Caddy image. It served all five
routes over loopback; response hashes matched the source files:

| Route | SHA-256 |
| --- | --- |
| `/` | `a1a0f4e5c1d4181af13b41f1c8b919e827252f09f61c244904656023bcb925d3` |
| `/agents/` | `d67af46b21f8bb428aa51218b814a2f5d6be28b3eef32b13234cb540a6fba467` |
| `/mine/` | `07911d4de4bef30bcdb9985757c05497cfca56d3ef92c4be7fef7c97cd480145` |
| `/pool/` | `10b544ffa37be50b9b00abc67354322ea56115a6f65404303decb46480d7208f` |
| `/llms.txt` | `648834f7980ae394337e0064600375a5be5121cff89a4b3eb1b81c8d56f3ab7f` |

## Main

Production baselines were checked before each copy, and replaced files were
backed up under `/opt/catecash/backups/pool-public-20261201` and
`/opt/catecash/backups/pool-public-consistency-20261201`. Only the approved
pages were copied. Only the `web` container was rebuilt and recreated; merch
and other services were not rebuilt. The host `.dockerignore` excludes secrets
and private files from the build context.

The rebuilt web container and public HTTPS responses matched all five tested
hashes. The independent website host also fetched
`https://pool.catecash.com/v1/status` and observed `ready: true`,
`payouts_enabled: true`, and a 1% operator fee. The website publishes the
1 CATE minimum, daily schedule, 240-block maturity, shielded sweep, and Mac
connection fields. Mainnet payouts remain unobserved until a pool block is
found and matures; the website does not claim a completed mainnet payment.
