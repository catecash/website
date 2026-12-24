# Catecash website

[Get started with Codex](CODEX.md): installation, credentials, launch, and monitoring.

[Catecash Roadmap](https://github.com/orgs/catecash/projects/1): network, wallet, token, NFT, launchpad, and swap targets.

## Browser wallet downloads

`dist/mine/` gives visitors a local devnet mining path and links to the Mac and Windows GPU miner GitHub guides. It explicitly distinguishes local development mining from the unopened public pool and public mining access.

`dist/wallet/` lists separate alpha packages and installation steps for Chrome, Brave, Firefox, and Safari. The Safari ZIP is a temporary macOS developer preview. Versioned archives in `dist/downloads/` package each browser’s built extension with `manifest.json` at the ZIP root. The wallet page links to each current package and its checksum. Rebuild and test the extension from a clean source revision, then verify the extracted package before publishing.

The separate `faucet/` application is live on all three networks: [devnet](https://catecash.com/faucet/devnet/), [testnet](https://catecash.com/faucet/testnet/), and [mainnet](https://faucet.catecash.com/). Its own README documents Turnstile, claim limits, dedicated payout signers, private routing, and hosting.

## Merch store

The main site links to `/merch/`, which sells the existing Printify Catecash shirt through Stripe Checkout. The Node service in `merch-server.mjs` creates Checkout Sessions and accepts signed Stripe webhooks. Paid orders are submitted to Printify with the Stripe session ID as the external order ID; Printify rejects duplicate IDs. Order receipts are stored in the `merch-orders` Docker volume. The current store is US-only, with standard shipping at $6.95 and shirt prices of $35–$43 by size.

Set `PRINTIFY_API_KEY`, a dedicated `MERCH_STRIPE_API_KEY`, and `STRIPE_WEBHOOK_SECRET` in the workspace root `.env` before deployment. Configure the Stripe webhook URL as `https://catecash.com/api/merch/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`. The deploy script transfers only these three values into private files under `/opt/catecash/secrets/` on the host. Compose mounts each file read-only under `/run/secrets/` in the merch container. Never commit the workspace env file or the secret files. Checkout returns unavailable until the webhook secret exists. The merch key needs Checkout Sessions write permission. Configure the Printify shop's order approval setting deliberately; automatic approval sends paid orders to production without another API call.

To test locally, run `node --test merch-server.test.mjs` and `docker compose config --quiet` with placeholder files in the ignored `secrets/` directory. Avoid sending a live payment during a smoke test. The Stripe success redirect does not itself confirm payment; fulfillment is initiated by the signed webhook.

## Network operator applications

The `/validator/` page accepts standard ($2,500) and expedited ($2,800) applications. Set `VALIDATOR_STANDARD_PRICE_ID` and `VALIDATOR_EXPEDITED_PRICE_ID` in the ignored workspace root `.env` to the matching active Stripe Price IDs. `deploy-host.sh` transfers them to restricted host files, and Compose mounts them read-only into the merch service. The same signed Stripe webhook records paid applications in the private `merch-orders` Docker volume under `/app/data/applications`; payment starts review but does not grant verified status. Keep those records restricted because they contain personal information.

Static site in `dist/`, served by Caddy. It is separate from the Catecash Zebra development checkout in `../source/catecash-zebra`.

## Network address directory

The home page lists these addresses and their status. Explorers are browser links; wallet gateways speak Zaino gRPC over TLS, and node addresses are P2P endpoints.

`dist/verify/` publishes the native Catecash genesis hashes and the separate Solana Catecoin mint and cluster identity pinned in the local Chrome wallet source. Keep those exact values in sync with the Zebra network contracts, wallet code, and live chain status. A matching name or ticker does not prove an asset is on the intended chain.

| Network | Explorer | Wallet gateway | Node | Status |
| --- | --- | --- | --- | --- |
| Devnet | `https://scan-devnet.catecash.com` | `https://wallet-devnet.catecash.com:443` | `devnet.catecash.com:34343` | Development services |
| Testnet | `https://scan-testnet.catecash.com` | `https://wallet-testnet.catecash.com:443` | `testnet.catecash.com:34353` | Private rehearsal; public P2P closed |
| Mainnet | `https://scan.catecash.com` | `wallet.catecash.com:443` | Private P2P | Private peers and mining; public explorer and wallet gateway available |

The deployment notes in `../source/catescan/deploy/` and `../source/catecash-zebra/docs/catecash/` are the source for the configured services. Mainnet is running on private peers; public peering and mining remain closed.

The page includes an evolutionary decorative motion field. It uses a small population of wave-field parameter sets, periodically selecting, crossing, and mutating them to vary particle paths. On desktop pointers, a red laser dot and a beam from the viewport edge follow the pointer exactly; a separate cat shadow evolves nearby jump targets through selection, crossover, and mutation. The overlay ignores pointer input, and the effect turns off for touch pointers and visitors who request reduced motion. Scroll reveals and pointer tilt add motion around the banknote art.

## Paper wallet design study

`dist/paper-wallet/` generates a transparent Catecash P2PKH address and its compressed WIF private key. The visitor explicitly selects devnet, testnet, or the mainnet candidate; the node checkout's network contracts supply the address and WIF prefixes. Browser WebCrypto supplies random bytes and SHA-256, while the locally bundled `@noble/curves` and `@noble/hashes` code derives the compressed secp256k1 public key and HASH160. Base58Check encoding is local. The page does not send generated key material to the server, and it does not generate a key on page load. Changing networks clears the current key. The denomination changes only artwork and labels; it does not fund the address. The single-wallet print has a folding private panel; the four- and sixteen-wallet layouts create separate keys and QR codes for each card. The banknote downloads a one-page PDF entirely in the browser, with six 5.5 × 2.83 inch bills filling a landscape US Letter page. The note artwork fills each bill; a pale, ink-saving security band carries the address and key text, with public and private QR seals set into its corners on the front, and the reverse is blank. Print at 100% scale with a borderless printer to cover the physical paper edges. The browser preview and PDF show the private QR openly in banknote mode, so anyone who sees the front can spend its funds. Back up the printout and test recovery in a compatible wallet before funding. Devnet encodings are provisional, testnet is in private rehearsal, and the mainnet identity remains a candidate; this page does not imply public launch. The strict CSP and `Cache-Control: no-transform` on this route prevent third-party scripts and Cloudflare injection; keep those headers. The bundled `qrcode.mjs` is Kazuhiko Arase's MIT-licensed `qrcode-generator` 2.0.4. The bundled noble code is MIT-licensed; see `dist/paper-wallet/noble-LICENSE.txt`.

Catecash mainnet is running on private peers, while the explorer and wallet gateway are public. Public peering and mining remain closed. The current design and unresolved protocol decisions are documented in [vision.md](docs/vision.md) and [protocol-plan.md](docs/protocol-plan.md).

## Production deployment: catecash.com

**Read [the website deployment guide](docs/deployment.md) before deploying.** Promote the exact approved files through its dev → test → main checks and record the results. The paper wallet's network selector does not replace these website release stages.

`catecash.com` and `www.catecash.com` are served from the existing Catecash Caddy container on the Hetzner host currently at `2.31.193.179` (`cincobot-web`). The host Caddy proxies those names to the container on `127.0.0.1:8081`. This server is the production deployment target. Publishing the separate Sites project does **not** update `catecash.com`.

For a static website release, follow the clean-bundle and host deployment procedure in [docs/deployment.md](docs/deployment.md). Pushing `main` does not deploy the site. Use the full-stack recovery script only when its entire file set and service changes are approved:

```sh
./deploy-host.sh 2.31.193.179 ~/.ssh/cincobot_deploy_ed25519
```

The script checks for the existing `/opt/catecash` installation before copying files, then rebuilds and restarts only its Compose service. Confirm the server IP before running if the host changes. Verify the public page after deployment, including the visible layout and current protocol text.

The Caddy web container needs no secrets. The merch service reads the Printify API key, dedicated merch Stripe API key, and Stripe webhook signing secret from read-only Compose secret mounts. The deploy script removes the former `/opt/catecash/merch.env` after a successful restart. The Hetzner API key is used only from the operator machine to manage hosting; do not copy the full workspace `.env` to the server or add it to either image.

The page embeds `dist/catecash.css` in `dist/index.html` so its styles load even if a separate stylesheet request fails. Keep the embedded copy in sync when changing the CSS. A prior Cloudflare cached response for `/catecash.css` contained an obsolete, much shorter stylesheet; the embedded CSS avoids that mismatch.

## Search and agent discovery

The static `dist/` directory now includes `robots.txt`, `sitemap.xml`, `llms.txt`, and `/agents/`. The home page has a visible FAQ and matching JSON-LD answers. The agents guide maps the source repositories and links to the maintained local devnet mining instructions. Keep its network-status language aligned with the node's mainnet checklist when the project changes. The mobile navigation remains visible without JavaScript; animation stays enabled when JavaScript runs and motion is permitted.
