---
name: cate-cash-basics
description: Orient users to cate cash, select the right network, and verify wallets, explorers, pool status, and public access.
homepage: https://catecash.com/skills/
---

# cate cash basics

Use this skill when someone is new to cate cash, asks which network or wallet to use, wants current network status, or needs a safe starting point.

## Establish the user's goal

1. Ask what they intend to do: learn, inspect the chain, test locally, use a wallet, mine through the public pool, develop against testnet, or operate infrastructure.
2. Determine whether value is expected to be real. Never let a network name remain implicit when funds, mining rewards, addresses, or keys are involved.
3. State the boundary before giving commands:
   - `catecash-mainnet` is the live private-peer chain exposed through public explorer and wallet services. Public P2P peering is closed.
   - The public mainnet pool is a separate HTTPS service. It is usable only when its live status reports both `ready: true` and `payouts_enabled: true`.
   - `catecash-testnet` is a private rehearsal network. Do not assume public P2P access.
   - `catecash-devnet` is for development and local rehearsals. Its assets have no mainnet value.

## Verify current status

1. Read https://catecash.com/agents/ and https://catecash.com/verify/.
2. Check the relevant explorer rather than relying on remembered heights:
   - mainnet: https://scan.catecash.com/
   - testnet: https://scan-testnet.catecash.com/
   - devnet: https://scan-devnet.catecash.com/
3. For pool mining, fetch https://pool.catecash.com/v1/status and record `network`, `ready`, `payouts_enabled`, `height`, and `warning`. Stop if the network is not `catecash-mainnet`. Do not start mining unless both readiness flags are true.
4. If sources disagree, report the disagreement and prefer live API evidence for present service status, versioned node contracts for network identity, and repository docs for supported procedures. Do not silently combine claims from different dates.

## Choose a wallet path

1. Start at https://catecash.com/wallet/ for the currently published browser-wallet packages and their limitations.
2. Use only an address for the selected network. For mining, require a transparent P2PKH address whose private key the user controls; a unified `cate1...` address is not a direct coinbase or pool payout address.
3. Never request a private key or recovery phrase. Ask only for a public address when a workflow needs one.
4. Treat the paper wallet at https://catecash.com/paper-wallet/ as a design study unless its page and current wallet documentation explicitly say otherwise.
5. Verify transactions and payouts on the explorer for the same network. A matching ticker or label is not proof of chain identity.

## Report clearly

Include the selected network, the live endpoint checked, the observed status and time, the wallet or explorer used, and any access limitation. Label devnet and testnet results as test assets. Never imply that private mainnet peering is publicly available.

## Canonical references

- https://catecash.com/agents/
- https://catecash.com/repositories/
- https://catecash.com/verify/
- https://github.com/catecash/zebra/tree/main/docs/catecash
