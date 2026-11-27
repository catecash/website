# Catecash faucet

Separate Node website for `https://faucet.catecash.com`. It offers **0.1 CATE per approved claim** to a checksummed mainnet transparent address. The defaults enforce one claim per address and per visitor IP every 24 hours, 10 CATE per UTC day, and 100 CATE lifetime. All limits are checked on the server; the browser only displays them.

## Current launch state

The site starts **closed** (`FAUCET_ENABLED=false`). A dedicated mainnet payout signer and wallet provisioning tool now live in `payout/`. The payout signer uses a bundled WASM build of the Catecash transaction engine, with mainnet support added in `source/catecash-chrome-wallet/engine/src/lib.rs`. The wallet key and payout token are generated locally under `private/`, ignored by Git. They are not yet installed on the gateway host. Do not enable claims until the host services, Turnstile keys, wallet backup, and funding are verified.

## Turnstile setup

Create a [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/get-started/) widget for `faucet.catecash.com`. Put its public site key in `TURNSTILE_SITE_KEY` and its private secret key in `TURNSTILE_SECRET_KEY`. The server validates each token with [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), and checks the returned hostname and `claim` action. Keep the secret out of the page and repository.

## Payout service contract

Set `PAYOUT_URL` to a private HTTPS or loopback endpoint and `PAYOUT_TOKEN` to a secret bearer token shared only with the payout service. For a request, the faucet sends:

```http
POST /your-payout-path
Authorization: Bearer <PAYOUT_TOKEN>
Idempotency-Key: <claim UUID>
Content-Type: application/json

{"id":"<claim UUID>","network":"catecash-mainnet","address":"<validated address>","amountAtoms":"10000000"}
```

The service in `payout/service.mjs` independently validates the network, amount, address, chain name, and genesis; enforces idempotency and its own daily and lifetime budgets; signs using the dedicated hot wallet; and broadcasts through Zebra's loopback RPC. It responds with a transaction ID only after broadcast acceptance. It never takes a private key from a visitor. A network error or ambiguous payout retains the signed transaction in the private ledger and blocks new payouts until reconciliation. Inspect the signer and chain before marking both ledgers `submitted` or `failed` with their respective `reconcile.mjs` tools. Never mark an uncertain payout failed.

## Local run

Node 20+; no dependencies. Copy `example.env` to a private `faucet.env`, fill the values, and load it with your process manager. The server itself does not parse env files. With defaults: `node server.mjs`, then visit `http://127.0.0.1:3080`. Run `npm test` for address, cooldown, budget, verification, and payout checks.

## Hosting

Build and run this directory's `compose.yaml` on the Catecash **web** host. Put the Turnstile secret and payout token in private host files `secrets/turnstile_secret_key` and `secrets/payout_token`. Compose mounts these files read-only at `/run/secrets/` in the faucet container. Set the public site key and other nonsecret settings as Compose environment variables, using `--env-file` if convenient. Remove secret assignments from any former `faucet.env` after migration. Add `Caddyfile.host.example`'s site block to the web host Caddyfile and point a DNS-only `faucet.catecash.com` A record to `2.31.193.179` while that remains its public IP. The web host Caddy proxy overwrites `X-Faucet-Client-IP`; the application rejects requests without that header and Docker binds the service to loopback. If proxying through Cloudflare, configure Caddy's trusted proxy ranges and client IP handling before enabling claims, so the IP cooldown uses the visitor rather than the proxy IP.

Build `payout/compose.yaml` on the **wallet gateway** host. The container shares host networking to reach Zebra RPC at `127.0.0.1:34332` and bind its payout endpoint to loopback. Put the dedicated wallet key at `/etc/catecash/faucet.key` and the payout token at `/etc/catecash/faucet-payout.token`, owned by the `catecash` service user with mode `0600`. Set `CATECASH_UID` and `CATECASH_GID` to that user's numeric IDs for Compose. The key, token, and Zebra RPC cookie are mounted read-only into the container; the payout ledger is a separate writable host mount. Keep a secure offline copy of the key before sending funds. Add the restricted payout route from `../../utilities/mainnet-wallet-Caddyfile` to the gateway Caddy configuration and validate it. This route accepts only POSTs from the web host IP, rewrites to the signer's loopback endpoint, and still requires the private bearer token. The web host gets only the payout token as a mounted secret; it never receives the wallet key. Point `PAYOUT_URL` to `https://wallet.catecash.com/api/faucet/payout`.

The bundled signer WASM SHA-256 is `7acab2683bbc3b90336d8210dabc3e841bd72af0f4194cc2b40dff7ea7792c4f`. Rebuild it from `source/catecash-chrome-wallet` with `npm run build:engine` after reviewing source changes, then copy the resulting WASM into `payout/`. The Rust unit test checks a mainnet transaction's branch and outputs; the Node tests check the bundled WASM, payout idempotency, and claim limits.

The claim ledger is in the `faucet-data` Docker volume. Back it up and run one faucet instance only; its atomic file writes and claim serialization are designed for one process, not a multi-host cluster. Fund the hot wallet only with the intended faucet allocation. Test a small mainnet payout and reconciliation path before enabling public claims.
