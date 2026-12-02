# Catecash faucet

Separate Node website for each Catecash chain: `https://catecash.com/faucet/devnet/`, `https://catecash.com/faucet/testnet/`, and `https://faucet.catecash.com/`. Each offers **0.1 CATE per approved claim** to a checksummed transparent address on its selected chain. The defaults enforce one claim per address and per visitor IP every 24 hours, 1 CATE per UTC day, and 10 CATE lifetime. All limits are checked on the server; the browser only displays them.

## Current launch state

All three sites are live as separate Docker Compose projects on `cincobot-web`: [devnet](https://catecash.com/faucet/devnet/), [testnet](https://catecash.com/faucet/testnet/), and [mainnet](https://faucet.catecash.com/). Each instance has its own managed Turnstile widget, mounted secrets, ledger volume, payout token, network-specific signer, and payout route. Dedicated payout signers run as read-only Podman containers on their respective Zebra hosts and bind to loopback. Wallet keys remain on their signer hosts; the web host receives only the corresponding payout token.

| Network | Public funding address | Web loopback | Payout host |
| --- | --- | --- | --- |
| Devnet | `yPi6eWnmv1oqnNQ6SStfGTKTo1aPtPR2nBk` | `127.0.0.1:8083` | `catecash-devnet-1` |
| Testnet | `EMGK3sH9HfAuTfqFZRXC1izdSBozdQKEuqb` | `127.0.0.1:8084` | `catecash-testnet-2` |
| Mainnet | `CaCpd4bhjmi3CfRrN1Jij5v4CUv5DhUNW97` | `127.0.0.1:8082` | `catecash-mainnet-candidate-gateway` |

The mainnet payout proxy is installed on `wallet.catecash.com`; it accepts only the web host and still requires the payout bearer token. Testnet uses the same restricted route pattern on `wallet-testnet.catecash.com` while preserving that hostname's default gRPC service. Devnet reaches its loopback signer through a dedicated authenticated SSH local forward. Caddy trusts `CF-Connecting-IP` only from Cloudflare's published proxy ranges and otherwise supplies the direct peer address, so visitor cooldowns use the real visitor IP without trusting a caller-provided header. Each network passed a real public 0.1 CATE claim through its website, Turnstile, signer, chain, and both ledgers before this launch state was recorded.

The public faucet cannot guarantee that a funded hot wallet will never be drained. A visitor can create fresh IPs and addresses. The server caps each payout at 0.1 CATE, each wallet at 1 CATE per UTC day and 10 CATE total, rejects wrong-chain destinations, checks Zebra's chain and genesis, and stops after an ambiguous payout. Keep only a small replenishable allocation in each hot wallet, back up its key offline, and monitor balances and ledgers. The devnet and testnet coins are separate from mainnet CATE.

## Turnstile setup

Create a separate managed [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/get-started/) widget for each network, covering `catecash.com` for devnet and testnet and `faucet.catecash.com` for mainnet. Put each public site key in that instance's `TURNSTILE_SITE_KEY` and mount its private secret key from a host file. The server validates each token with [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), and checks the returned hostname and `claim` action. Keep secrets out of the page and repository; do not rotate a live widget merely to redeploy the service.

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

Build and run this directory's `compose.yaml` on the Catecash **web** host. Put the Turnstile secret and payout token in private host files `secrets/turnstile_secret_key` and `secrets/payout_token`. Compose mounts these files read-only at `/run/secrets/` in the faucet container. Set the public site key and other nonsecret settings as Compose environment variables, using `--env-file` if convenient. Remove secret assignments from any former `faucet.env` after migration. The Compose service uses host networking and binds the Node process to `127.0.0.1:${FAUCET_HOST_PORT}` so a loopback payout tunnel remains reachable without exposing the application port. Add `Caddyfile.host.example`'s route blocks to the web host Caddyfile. The proxy overwrites `X-Faucet-Client-IP`; the application rejects requests without that header. When proxying through Cloudflare, keep its published source ranges current and trust `CF-Connecting-IP` only for requests from those ranges.

Run three Compose projects, each with its own `CATE_NETWORK`, `PUBLIC_ORIGIN`, `FAUCET_HOST_PORT` (8083 devnet, 8084 testnet, 8082 mainnet), `TURNSTILE_SECRET_FILE`, and `PAYOUT_TOKEN_HOST_FILE`. Devnet and testnet use `PUBLIC_ORIGIN=https://catecash.com`; mainnet uses `https://faucet.catecash.com`. Compose project names isolate the ledgers and volumes. The web host Caddyfile strips `/faucet/devnet/` and `/faucet/testnet/` before proxying to their respective ports. For a new deployment, leave `FAUCET_ENABLED=false` until that network's widget, trusted visitor IP, private signer route, wallet backup, funding, chain identity, and small end-to-end payout are verified.

Build `payout/compose.yaml` on the **wallet gateway** host. The container shares host networking to reach Zebra RPC at `127.0.0.1:34332` and bind its payout endpoint to loopback. Put the dedicated wallet key and payout token in restricted `/etc/catecash/` files owned by the `catecash` service user with mode `0400`. Set `CATECASH_UID` and `CATECASH_GID` to that user's numeric IDs for Compose. The key and token are mounted read-only into the container; the payout ledger is a separate writable host mount. Zebra RPC must remain loopback-only. The running devnet and mainnet RPC endpoints currently require cookie authentication; mount each cookie read-only and set `CATE_RPC_COOKIE_FILE`. Testnet currently accepts loopback RPC without a cookie. Keep a secure offline copy of the key before sending funds. Add the restricted payout route from `../../utilities/mainnet-wallet-Caddyfile` to the gateway Caddy configuration and validate it. This route accepts only POSTs from the web host IP, rewrites to the signer's loopback endpoint, and still requires the private bearer token. The web host gets only the payout token as a mounted secret; it never receives the wallet key. Point `PAYOUT_URL` to `https://wallet.catecash.com/api/faucet/payout`.

For devnet and testnet, use their own Zebra hosts and set `CATE_NETWORK`, `CATE_RPC_URL`, `FAUCET_KEY_HOST_FILE`, `PAYOUT_TOKEN_HOST_FILE`, and `PAYOUT_LEDGER_HOST_DIR` to separate paths. The remote payout route must allow only the web host and still require the bearer token. Do not point a signer at the other network's RPC or share any key, token, or ledger. `payout/Caddyfile.testnet-edge.example` shows how the testnet edge reserves `/api/faucet/payout` for the web host while forwarding all other HTTP/2 traffic to Zaino on loopback. Its companion service and certificate hook examples preserve the existing TLS identity without exposing the signer.

The bundled signer WASM SHA-256 is `7acab2683bbc3b90336d8210dabc3e841bd72af0f4194cc2b40dff7ea7792c4f`. Rebuild it from `source/catecash-chrome-wallet` with `npm run build:engine` after reviewing source changes, then copy the resulting WASM into `payout/`. The Rust unit test checks a mainnet transaction's branch and outputs; the Node tests check the bundled WASM, payout idempotency, and claim limits.

The claim ledger is in the `faucet-data` Docker volume. Back it up and run one faucet instance only; its atomic file writes and claim serialization are designed for one process, not a multi-host cluster. Fund the hot wallet only with the intended faucet allocation. After any routing, credential, wallet, or chain change, disable that network and repeat the small end-to-end payout and reconciliation checks before reopening it.
