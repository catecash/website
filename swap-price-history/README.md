# Swap price history

One collector requests the official Solana Catecoin mint’s DEX Screener quote
once per second in steady state. Requests run serially. The collector times out
after four seconds and backs off on errors and rate limits. It preserves the
provider’s retry delay across restarts. The provider may repeat cached quotes.

SQLite stores up to the last 24 hours of observations, pruned on successful
writes. Each recorded second contains the verified USD quote and optional
rolling six-hour and 24-hour USD volumes from the same response. Missing volume
is stored as null. A zero is kept. The website displays the 24-hour window and
derives native CATE prices as 100 times the Solana Catecoin observations.

`GET /swap/api/price-history` reads only the latest 15 minutes of SQLite
observations, limited to 900 points. It accepts no user-selected tokens or
upstream requests. `current`, `empty`, `stale`, and `unavailable` describe
the stored result. Each point is `[epochSecond, usd, volume6h, volume24h]`.

Deploy the Compose project once with its persistent named volume and fixed
loopback port 8093. Add the exact Caddy route in `Caddyfile.host.example` after
validating the service locally. The ordinary website release publishes the
browser assets. To suspend upstream requests, stop the `collector` service
without deleting the volume. Release an API and page rollback separately.
