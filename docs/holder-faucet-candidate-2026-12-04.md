# Holder faucet candidate check, 2026-12-04

Repository: `catecash/website`, branch `codex/catecash-holder-faucet`. The source candidate through `6385ee3` keeps both holder claim and payout gates off by default. This records the preparation and disabled infrastructure release; it does **not** mean live claims are open.

## Dev

- Reviewed the staged source and Docker contexts; no live credential or wallet key is included.
- `node --test holder-faucet/*.test.mjs faucet/payout/service.test.mjs`: 18 passing tests. The bundled WASM signer accepts a 100 CATE payout from a funded test UTXO and rejects an amount equal to the UTXO without a fee margin.
- `node --check dist/earn/holder.js` and `git diff --check`: passed.
- A localhost preview served `/earn/` and `/earn/holder.js`, showing the 1 million CATECASH minimum, 0.1 CATE per million daily rate, 8-decimal round-down, 24-hour holding rule, and closed claim status.
- `docker compose config -q` passed for the holder and payout signer candidates with placeholder nonsecret paths.

## Isolated test

- Built the production website Dockerfile, holder Dockerfile, and payout signer Dockerfile from the clean committed candidate. Image IDs: site `sha256:e7d60f669a4f81cf9048c3a1485f456b175c7e8e697629b33850dc3eb0832562`; holder `sha256:b1933a295f0374a1aaa9876857de80b307f04a5a0c0e3ed3dd56f5508a5059f6`; signer `sha256:aef4b8f29c1cc74a052160999d80d7e5e1b18e4b92d611331f6e3a8b2989b360`.
- Isolated Caddy returned HTTP 200 for `/earn/`, with `X-Content-Type-Options: nosniff`, the chosen terms, and claims closed. Container file hashes matched the development bundle exactly:
  - `dist/earn/index.html`: `af9534496707f17493b9c67588603105c7b441392a7ea8f6be6f4a53fa90746b`
  - `dist/earn/holder.js`: `867b2e3967eabd259179962c60710ff0cffd04ac48fa373cc9887d390710c0c2`
- Isolated holder API returned `claimsOpen: false`; `/api/holder/claim` returned HTTP 503. Temporary test containers were removed.

## Disabled infrastructure release and remaining gate

- SSH initially timed out because both Hetzner cloud SSH firewalls allowed only another source IP. A temporary single-IP `/32` rule restored access; it was removed after each inspection or change. The baseline public page and signer source SHA-256 hashes exactly matched `8955fac`.
- The existing signer ledger contained three submitted starter claims totaling 0.3 CATE, no reserved or signed claims, and no holder claims. The local mainnet Zebra RPC reported four mature UTXOs totaling 339.6997 CATE at the existing shared wallet. No wallet key or cookie was read into this workspace.
- The gateway now runs the candidate signer image with `HOLDER_PAYOUT_ENABLED` absent (closed). The existing systemd unit was backed up, and the original starter route returned HTTP 400 for an intentionally invalid request while the holder route returned HTTP 503. Its Caddy route for holder payouts is restricted to the Catecash web host; a direct outside POST returned HTTP 404. No new payout wallet or secret mount was created.
- The web host now runs the separate holder container with `HOLDER_CLAIMS_ENABLED=false`, user `1000:1000`, a restricted holder ledger directory, and read-only mounts of the existing mainnet payout token and existing Catecash.com devnet Turnstile secret. The new host Caddy route returns public `claimsOpen:false`; public `/api/holder/claim` returns HTTP 503. A fresh unfunded Solana key completed a live non-payout challenge and signature verification and returned zero CATECASH.
- The public Solana RPC answered a finalized balance and token-account history request, including `minContextSlot`, for a known CATECASH holder. The account has not yet reached 24 hours without activity, so the eligibility check correctly rejected it. `getTokenLargestAccounts` was rate-limited with JSON-RPC 429; launch traffic reliability remains unproven.
- Production still serves the older closed `/earn/` page until the reviewed static bundle reaches `main`. The automatic website workflow deploys only `dist/` and cannot install the infrastructure above.
- Before enabling payouts, complete a real extension-to-site wallet approval check and a non-payout live eligibility test, confirm the Turnstile action on the reused Catecash.com widget, and verify the signer and holder ledgers again. The new token was first observed on Dec 4, 2026; a holder cannot qualify before a full 24-hour quiet period. Keep both gates off until these checks pass.
