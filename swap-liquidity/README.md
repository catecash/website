# Solana swap liquidity

The public swap page requests only the saved aggregate from `GET /swap/api/liquidity`.
The service refreshes approximately every 15 seconds and stores the latest
successful observation and validated offers together in its SQLite volume.
Public requests read SQLite and never trigger RPC requests. After a failed
poll or when the latest result is over 45 seconds old, the endpoint returns
the previous observation with status `stale`. With no saved result it returns
`503` and status `unavailable`. The website labels previous totals as stale.

The service verifies the Solana cluster, pinned iOS program and upgrade
authority, official mint and asset settings. It counts finalized open offers
within the iOS acceptance window after checking their derived Token-2022 vaults
and exact funding. A verified read with zero eligible offers reports zero.
All account reads are read-only.

## Deployment

Deploy this directory as its own Docker Compose project on the website host.
It listens on host loopback port 8092 and retains SQLite in the Compose volume.
Use the default server-side Solana RPC or place a private `SOLANA_RPC_URL` in
an operator-only environment file. Keep it out of Git, browser assets, and
command output. Never remove the volume during an upgrade.

Validate the loopback response, then add the exact route in
`Caddyfile.host.example` to the existing website host Caddy route. Validate
the candidate host Caddy configuration before reloading. The ordinary
website release workflow publishes the browser assets separately and
preserves the host's Caddy routes. Roll the service back independently
without deleting its volume.
