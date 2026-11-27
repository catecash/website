# Catecash faucet

Separate Node website for each Catecash chain: `https://catecash.com/faucet/devnet/`, `https://catecash.com/faucet/testnet/`, and `https://faucet.catecash.com/`. Each offers **0.1 CATE per approved claim** to a checksummed transparent address on its selected chain. The defaults enforce one claim per address and per visitor IP every 24 hours, 1 CATE per UTC day, and 10 CATE lifetime. All limits are checked on the server; the browser only displays them.

## Current launch state

All three sites are publicly reachable **closed** (`FAUCET_ENABLED=false`) on `cincobot-web` as separate Docker Compose projects. Devnet and testnet are routed through distinct paths on `catecash.com`; mainnet uses `faucet.catecash.com`. The homepage network cards link to all three. Dedicated payout signers run as read-only Podman containers on their respective Zebra hosts, bound to loopback. Their wallet keys and payout tokens are separate read-only host files, and the existing mainnet key was retained. The web host does not yet have live payout tokens or Turnstile secrets. Do not enable claims until each Turnstile key, web-to-signer route, wallet backup, funding, chain identity, and small payout are verified.

| Network | Public funding address | Web loopback | Payout host |
| --- | --- | --- | --- |
| Devnet | `yPi6eWnmv1oqnNQ6SStfGTKTo1aPtPR2nBk` | `127.0.0.1:8083` | `catecash-devnet-1` |
| Testnet | `EMGK3sH9HfAuTfqFZRXC1izdSBozdQKEuqb` | `127.0.0.1:8084` | `catecash-testnet-2` |
| Mainnet | `CaCpd4bhjmi3CfRrN1Jij5v4CUv5DhUNW97` | `127.0.0.1:8082` | `catecash-mainnet-candidate-gateway` |

The mainnet payout proxy route is installed on `wallet.catecash.com`; it accepts only POST requests from the web host and requires the payout bearer token. The web host's token file is still empty. Both public hostnames currently use Cloudflare proxying, so the faucet origins see Cloudflare IPs. Configure and verify trusted client IP handling, or make the relevant hostname DNS-only, before opening claims. The devnet and testnet signer endpoints have no web-to-signer routes yet. The homepage links and all three closed pages have been verified over HTTPS.

The public faucet cannot guarantee that a funded hot wallet will never be drained. A visitor can create fresh IPs and addresses. The server caps each payout at 0.1 CATE, each wallet at 1 CATE per UTC day and 10 CATE total, rejects wrong-chain destinations, checks Zebra's chain and genesis, and stops after an ambiguous payout. Keep only a small replenishable allocation in each hot wallet, back up its key offline, and monitor balances and ledgers. The devnet and testnet coins are separate from mainnet CATE.

## Turnstile setup

Create [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/get-started/) widgets covering `catecash.com` and `faucet.catecash.com`. Put each public site key in that instance's `TURNSTILE_SITE_KEY` and mount its private secret key from a host file. The server validates each token with [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), and checks the returned hostname and `claim` action. Keep secrets out of the page and repository.

## Payout service contract

Set `PAYOUT_URL` to a private HTTPS or loopback endpoint and `PAYOUT_TOKEN` to a secret bearer token shared only with the payout service. For a request, the faucet sends:

```http
POST /your-payout-path
Authorization: Bearer <PAYOUT_TOKEN>
Idempotency-Key: <claim UUID>
Content-Type: application/json

{"id":"<claim UUID>","network":"catecash-<selected network>","address":"<validated address>","amountAtoms":"10000000"}
```

The service in `payout/service.mjs` independently validates the network, amount, address, chain name, and genesis; enforces idempotency and its own daily and lifetime budgets; signs using the dedicated hot wallet; and broadcasts through Zebra's loopback RPC. It responds with a transaction ID only after broadcast acceptance. It never takes a private key from a visitor. A network error or ambiguous payout retains the signed transaction in the private ledger and blocks new payouts until reconciliation. Inspect the signer and chain before marking both ledgers `submitted` or `failed` with their respective `reconcile.mjs` tools. Never mark an uncertain payout failed.

## Local run

Node 20+; no dependencies. Set `CATE_NETWORK` to `devnet`, `testnet`, or `mainnet` with a matching `PUBLIC_ORIGIN` and separate data directory. Copy `example.env` to a private env file and load it with your process manager. The server itself does not parse env files. With defaults: `node server.mjs`, then visit `http://127.0.0.1:3080`. Run `npm test` for address, cooldown, budget, verification, signer, and payout checks.

## Hosting

Build and run this directory's `compose.yaml` on the Catecash **web** host. Put the Turnstile secret and payout token in private host files `secrets/turnstile_secret_key` and `secrets/payout_token`. Compose mounts these files read-only at `/run/secrets/` in the faucet container. Set the public site key and other nonsecret settings as Compose environment variables, using `--env-file` if convenient. Remove secret assignments from any former `faucet.env` after migration. Add `Caddyfile.host.example`'s site block to the web host Caddyfile and point a DNS-only `faucet.catecash.com` A record to `2.31.193.179` while that remains its public IP. The web host Caddy proxy overwrites `X-Faucet-Client-IP`; the application rejects requests without that header and Docker binds the service to loopback. If proxying through Cloudflare, configure Caddy's trusted proxy ranges and client IP handling before enabling claims, so the IP cooldown uses the visitor rather than the proxy IP.

Run three Compose projects, each with its own `CATE_NETWORK`, `PUBLIC_ORIGIN`, `FAUCET_HOST_PORT` (8083 devnet, 8084 testnet, 8082 mainnet), `TURNSTILE_SECRET_FILE`, and `PAYOUT_TOKEN_HOST_FILE`. Devnet and testnet use `PUBLIC_ORIGIN=https://catecash.com`; mainnet uses `https://faucet.catecash.com`. Compose project names isolate the ledgers and volumes. The web host Caddyfile strips `/faucet/devnet/` and `/faucet/testnet/` before proxying to their respective ports. Keep all three closed until separately verified.

Build `payout/compose.yaml` on the **wallet gateway** host. The container shares host networking to reach Zebra RPC at `127.0.0.1:34332` and bind its payout endpoint to loopback. Put the dedicated wallet key and payout token in restricted `/etc/catecash/` files owned by the `catecash` service user with mode `0400`. Set `CATECASH_UID` and `CATECASH_GID` to that user's numeric IDs for Compose. The key and token are mounted read-only into the container; the payout ledger is a separate writable host mount. Zebra RPC must remain loopback-only. The running devnet and mainnet RPC endpoints currently require cookie authentication; mount each cookie read-only and set `CATE_RPC_COOKIE_FILE`. Testnet currently accepts loopback RPC without a cookie. Keep a secure offline copy of the key before sending funds. Add the restricted payout route from `../../utilities/mainnet-wallet-Caddyfile` to the gateway Caddy configuration and validate it. This route accepts only POSTs from the web host IP, rewrites to the signer's loopback endpoint, and still requires the private bearer token. The web host gets only the payout token as a mounted secret; it never receives the wallet key. Point `PAYOUT_URL` to `https://wallet.catecash.com/api/faucet/payout`.

For devnet and testnet, use their own Zebra hosts and set `CATE_NETWORK`, `CATE_RPC_URL`, `FAUCET_KEY_HOST_FILE`, `PAYOUT_TOKEN_HOST_FILE`, and `PAYOUT_LEDGER_HOST_DIR` to separate paths. The remote payout route must allow only POSTs from the web host and still require the bearer token. Do not point a signer at the other network's RPC or share any key, token, or ledger.

The bundled signer WASM SHA-256 is `7acab2683bbc3b90336d8210dabc3e841bd72af0f4194cc2b40dff7ea7792c4f`. Rebuild it from `source/catecash-chrome-wallet` with `npm run build:engine` after reviewing source changes, then copy the resulting WASM into `payout/`. The Rust unit test checks a mainnet transaction's branch and outputs; the Node tests check the bundled WASM, payout idempotency, and claim limits.

The claim ledger is in the `faucet-data` Docker volume. Back it up and run one faucet instance only; its atomic file writes and claim serialization are designed for one process, not a multi-host cluster. Fund the hot wallet only with the intended faucet allocation. Test a small mainnet payout and reconciliation path before enabling public claims.
