# Catecash website

## Merch store

The main site links to `/merch/`, which sells the existing Printify Catecash shirt through Stripe Checkout. The Node service in `merch-server.mjs` creates Checkout Sessions and accepts signed Stripe webhooks. Paid orders are submitted to Printify with the Stripe session ID as the external order ID; Printify rejects duplicate IDs. Order receipts are stored in the `merch-orders` Docker volume. The current store is US-only, with standard shipping at $6.95 and shirt prices of $35–$43 by size.

Set `PRINTIFY_API_KEY`, a dedicated `MERCH_STRIPE_API_KEY`, and `STRIPE_WEBHOOK_SECRET` in the workspace root `.env` before deployment. Configure the Stripe webhook URL as `https://catecash.com/api/merch/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. The deploy script transfers only these three keys into a private `merch.env` on the host. Never commit either env file. Checkout returns unavailable until the webhook secret exists. The merch key needs Checkout Sessions write permission. Configure the Printify shop's order approval setting deliberately; automatic approval sends paid orders to production without another API call.

To test locally, run `node --test merch-server.test.mjs` and `docker compose config --quiet` with a temporary `merch.env` containing the three names. Avoid sending a live payment during a smoke test. The Stripe success redirect does not itself confirm payment; fulfillment is initiated by the signed webhook.

## Early network operator applications

`/validator/` collects operator details and sends the applicant to Stripe Checkout for a one-time processing fee. The standard Stripe product is $2,500; expedited processing is $2,800 and puts the application in the priority review queue. Verified operator status requires separate approval; neither option guarantees approval or a review deadline. Mainnet is running on private peers; public operator access requires approval. The signed Stripe webhook writes paid applications to the private `merch-orders` Docker volume under `/app/data/applications`; it never sends them to Printify. Review applications on the host with `docker compose -f /opt/catecash/compose.yaml --project-directory /opt/catecash exec merch ls /app/data/applications`. The application details are in individual JSON records. Limit operator access to these records because they contain personal information.

Set `VALIDATOR_STANDARD_PRICE_ID` and `VALIDATOR_EXPEDITED_PRICE_ID` in the workspace root `.env` to the live Stripe Price IDs. The deploy script copies those two IDs into `merch.env` alongside the existing payment secrets. The existing signed webhook handles paid validator sessions. The Checkout redirect is informational only; the application enters review after the paid webhook is recorded.

Static site in `dist/`, served by Caddy. It is separate from the Catecash Zebra development checkout in `../source/catecash-zebra`.

## Network address directory

The home page lists these addresses and their status. Explorers are browser links; wallet gateways speak Zaino gRPC over TLS, and node addresses are P2P endpoints.

| Network | Explorer | Wallet gateway | Node | Status |
| --- | --- | --- | --- | --- |
| Devnet | `https://scan-devnet.catecash.com` | `https://wallet-devnet.catecash.com:443` | `devnet.catecash.com:34343` | Development services |
| Testnet | `https://scan-testnet.catecash.com` | `https://wallet-testnet.catecash.com:443` | `testnet.catecash.com:34353` | Private rehearsal; public P2P closed |
| Mainnet | `https://scan.catecash.com` | `wallet.catecash.com:443` | Private P2P | Running on private peers; public explorer and wallet gateway available |

The deployment notes in `../source/catescan/deploy/` and `../source/catecash-zebra/docs/catecash/` are the source for the configured services. Public mainnet P2P and mining remain closed while release gates are open.

The page includes an evolutionary decorative motion field. It uses a small population of wave-field parameter sets, periodically selecting, crossing, and mutating them to vary particle paths. On desktop pointers, a red laser dot and a beam from the viewport edge follow the pointer exactly; a separate cat shadow evolves nearby jump targets through selection, crossover, and mutation. The overlay ignores pointer input, and the effect turns off for touch pointers and visitors who request reduced motion. Scroll reveals and pointer tilt add motion around the banknote art.

## Paper wallet design study

`dist/paper-wallet/` prints a single transparent Catecash P2PKH address and its compressed WIF private key. The visitor explicitly selects devnet, testnet, or the mainnet candidate; the node checkout's network contracts supply the address and WIF prefixes. Browser WebCrypto supplies random bytes and SHA-256, while the locally bundled `@noble/curves` and `@noble/hashes` code derives the compressed secp256k1 public key and HASH160. Base58Check encoding is local. The page does not send generated key material to the server, and it does not generate a key on page load. Changing networks clears the current key. The denomination changes only artwork and labels; it does not fund the address. The private half folds inward, then the artwork flap folds down. The WIF is shown only while the slider is held or during printing. The printout is a bearer secret and must be backed up and tested in a compatible wallet before funding. Devnet encodings are provisional, testnet is in private rehearsal, and the mainnet identity remains a candidate; this page does not imply public launch. The strict CSP and `Cache-Control: no-transform` on this route prevent third-party scripts and Cloudflare injection; keep those headers. The bundled `qrcode.mjs` is Kazuhiko Arase's MIT-licensed `qrcode-generator` 2.0.4. The bundled noble code is MIT-licensed; see `dist/paper-wallet/noble-LICENSE.txt`.

Catecash mainnet is running on private peers with a public explorer and wallet gateway. Public P2P and mining remain closed while release gates are open. The current design and unresolved protocol decisions are documented in [vision.md](docs/vision.md) and [protocol-plan.md](docs/protocol-plan.md).

## Production deployment: catecash.com

`catecash.com` and `www.catecash.com` are served from the existing Catecash Caddy container on the Hetzner host currently at `2.31.193.179` (`cincobot-web`). The host Caddy proxies those names to the container on `127.0.0.1:8081`. This server is the production deployment target. Publishing the separate Sites project does **not** update `catecash.com`.

After changing `dist/`, deploy from this directory:

```sh
./deploy-host.sh 2.31.193.179 ~/.ssh/cincobot_deploy_ed25519
```

The script checks for the existing `/opt/catecash` installation before copying files, then rebuilds and restarts only its Compose service. Confirm the server IP before running if the host changes. Verify the public page after deployment, including the visible layout and current protocol text.

The Caddy web container needs no secrets. The merch service receives only the Printify API key, dedicated merch Stripe API key, and Stripe webhook signing secret through `/opt/catecash/merch.env` on the host. The Hetzner API key is used only from the operator machine to manage hosting; do not copy the full workspace `.env` to the server or add it to either image.

The page embeds `dist/catecash.css` in `dist/index.html` so its styles load even if a separate stylesheet request fails. Keep the embedded copy in sync when changing the CSS. A prior Cloudflare cached response for `/catecash.css` contained an obsolete, much shorter stylesheet; the embedded CSS avoids that mismatch.

## Search and agent discovery

The static `dist/` directory now includes `robots.txt`, `sitemap.xml`, `llms.txt`, and `/agents/`. The home page has a visible FAQ and matching JSON-LD answers. The agents guide maps the source repositories and links to the maintained local devnet mining instructions. Keep its network-status language aligned with the node's mainnet checklist when the project changes. The mobile navigation remains visible without JavaScript; animation stays enabled when JavaScript runs and motion is permitted.
