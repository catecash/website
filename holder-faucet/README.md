# Catecash Solana holder verification

This directory contains **offline building blocks**, not an open holder faucet. Nothing here is routed by the website Caddyfile, deployed as a service, or connected to a payout signer. The public `/earn/` page remains a coming-soon announcement.

## Existing wallet login

The website already runs Catedenity at `/api/catedenity/*`. Its browser helper uses an EIP-1193 Ethereum provider and `personal_sign`; its server verifies an Ethereum SIWE message and creates a profile session. The challenge, single-use nonce, expiry, origin binding, and server-side session pattern are reusable. This change adds a **separate Solana signature verifier** to Catedenity and uses it for the holder proof. The Catecash Chrome browser plugin already has a Solana account; a separate plugin branch now recognizes the new CATECASH mint and can sign a message internally. It still does not expose a user-approved website connection or claim UI. The Brave, Firefox, and Safari plugin repositories do not currently include the Solana wallet module. A Catedenity Ethereum profile or cookie must never be treated as proof of CATECASH holdings.

## Implemented proof boundary

`verification.mjs` pins the Solana mainnet genesis hash and the new CATECASH mint. It creates a five-minute, single-use challenge that binds the website origin, Solana account, exact token mint, Catecash mainnet destination, and nonce. It verifies the Solana account's Ed25519 signature through Catedenity's Solana module. It then checks the **current finalized** Token-2022 balance through server-side Solana RPC, validates the mint program and decimals, validates every returned token account's owner and mint, and fails closed on malformed or stale responses. `verifyCurrentHolder` requires a positive threshold supplied by a future policy; no threshold is hard-coded here.

The current wallet must gain an explicit, user-approved way to sign this challenge and return its Solana account plus Catecash mainnet destination. Reuse Catedenity's session lifecycle where suitable, but keep the identity type and cookie scope separate from Ethereum profiles. The server must retain issued challenges, consume them atomically, and use the verified Solana account as the claim identity. The browser-supplied address or balance is never authoritative.

## Before claims can open

- Publish the minimum qualifying balance and the reward policy: fixed or proportional amount, claim interval or one-time rule, total and daily budgets, and how a transfer between wallets affects eligibility. These amounts have deliberately not been chosen here.
- Add an explicit Catecash-wallet website signing flow for the Solana account. Bind the signed message to the chosen Catecash mainnet receiving address, and test account changes, expiry, replay, and logout. The existing Ethereum-only login cannot stand in for this.
- Add a dedicated holder claim ledger keyed by verified Solana account, Catecash destination, and a privacy-preserving visitor identifier; serialize reservations and maintain idempotency across payout timeouts. Add rate limiting and human verification. Fresh wallets and IPs can still evade simple limits, so keep reserves small and monitor abuse.
- Add a **separate**, funded mainnet payout allocation and signer policy. The existing starter faucet's signer accepts exactly 0.1 CATE per claim and has its own budget and ledger; do not silently reuse its amount or reserve for holder rewards.
- Integrate the verifier and claim ledger in a dedicated server with a closed-by-default flag. Test a small payout, reconciliation, reserve exhaustion, wrong-network rejection, and ambiguous broadcast recovery before opening claims. Mount any signer token and key as separate read-only secret files outside the build context.

Run `node --test holder-faucet/verification.test.mjs` from the website repository. The tests cover signature binding and replay, token-account validation, finalized slot checks, and threshold enforcement. A read-only call against Solana mainnet using an empty public account returned zero balance with the expected mint and cluster identities.
