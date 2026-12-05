# Holder faucet wallet and status release (2026-12-05 UTC)

This release prepares the holder claim page for activation. The production claim and payout switches remain disabled until the separate live host checks pass.

## Dev

- Website source: `catecash/website`, branch `codex/catecash-holder-faucet`, based on main `31a2922`.
- Chrome wallet 0.1.3 source: `catecash/catecash-chrome-wallet` commit `f5e39ba1fa0892f35ca5935a44b127a3fa2e12cf`; built from the published 0.1.2 wallet to preserve its existing Solana address derivation.
- Chrome wallet: 22 tests passed, including holder mint transfer, stable wallet address, and signed holder proof. An integration check confirmed the wallet signs the website challenge and the website verifier accepts it. The wallet extension UI was not manually exercised in Chrome.
- Website: `node --check dist/earn/holder.js`; 11 holder API tests passed, including the open verification response and closed claim route.
- The wallet ZIP passed `unzip -t`.

## Test

- Built the exact changed website bundle with the production `Dockerfile` and `Caddyfile`, served it on a loopback port, and confirmed the following hashes matched the dev files:

| File | SHA-256 |
| --- | --- |
| `dist/earn/index.html` | `939c144c09da8fb099ea7b8d12633f2cc2ebbf2e1def0082b9fa710f63e9b74e` |
| `dist/earn/holder.js` | `ea9fa2dde76d1914a72233b74737cad5fc82a2015ca90211694daf266c85f8b2` |
| `dist/wallet/index.html` | `848dfbf1e6d8dd0e6cf137f342843484e79e0c0f03d9f89b4feee1ab47ce9737` |
| `dist/downloads/catecash-wallet-chrome-0.1.3.zip` | `04ff203675fd8c641b567afae89bdb92ce8a083840a6187170aeca8f76e61a05` |

- Built the holder API with `Holder.Dockerfile`; isolated `GET /api/holder/status` reported `claimsOpen:false`, and `POST /api/holder/claim` returned 503. Both test containers were stopped afterward.

## Main and activation

The automatic website workflow must deploy the immutable static bundle and verify its marker. The already installed holder API and payout signer remain separately gated. After the website deployment, replace only the holder API source/image, verify it while disabled, and then enable the signer before enabling the holder API. Check live status, a fresh non-payout wallet proof, the restricted payout route, and the existing starter faucet. Never use a synthetic funded claim or send a payout as a smoke test.
