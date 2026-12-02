---
name: cate-cash-pool-mining
description: Set up cate cash public pool mining, verify accepted shares, and track block credits and payouts without overclaiming.
homepage: https://catecash.com/pool/
---

# cate cash public pool mining

Use this skill for the public mainnet pool workflow, from readiness checks through accepted shares and payout verification.

## Preconditions

1. Read https://catecash.com/pool/ and the current miner guide for the user's platform.
2. Fetch https://pool.catecash.com/v1/status. Confirm `network` is `catecash-mainnet`. Continue only when `ready` and `payouts_enabled` are both `true`; otherwise report the status and stop before launching a worker.
3. Require a public mainnet transparent P2PKH payout address controlled and backed up by the user. Never request or transmit its private key or recovery phrase.
4. Use `https://pool.catecash.com` as the pool URL, without `/v1/status`.

## Configure a worker

For the official Apple Silicon miner from https://github.com/catecash/catecash-gpu-miner:

1. Build and list devices with `make` and `make devices` as documented in `GETTING_STARTED.md`.
2. In the app, select Pool mode and Mainnet.
3. Enter the pool URL, public payout address, and a non-secret worker name.
4. Choose `proportional` or `pplns` only after reading the current plan definitions on https://catecash.com/pool/.
5. Start at a conservative duty cycle such as 20%, click Test Pool, and continue only after the network and address checks pass.

For the CLI, run a connection-only check first:

```sh
python3 pool_client.py --pool-url https://pool.catecash.com \
  --network catecash-mainnet --payout-address YOUR_MAINNET_P2PKH_ADDRESS \
  --worker YOUR_WORKER --plan proportional --intensity 20 --check
```

Remove `--check` only after it passes. Add `--max-shares 1` for a bounded first share test. Press Ctrl-C to stop a continuous worker.

For Windows, use https://github.com/catecash/catecash-pc-gpu-miner and its README. Confirm that the checked-out version actually supports the public pool workflow before giving UI steps; do not copy macOS-only commands into PowerShell.

## Interpret results

1. An `Accepted share` means the submitted share met pool difficulty.
2. A share is not automatically a mainnet block. A pool-attributed block is a separate event.
3. A block is not automatically a spendable credit. Confirm plan attribution, maturity, and the pool ledger status.
4. A scheduled payment is not a confirmed payment. Obtain the payout transaction ID and verify it on https://scan.catecash.com/.
5. Use the current pool page for fee, maturity, threshold, and schedule. Do not hardcode those values into a long-running automation without rechecking them.

## Troubleshoot safely

- On network mismatch, stop immediately and reselect the address and network together.
- On rejected shares, capture the public error, worker configuration, and software revision; never print keys, phrases, RPC cookies, or authorization headers.
- On no accepted share, verify device detection, clock, pool readiness, job freshness, intensity, and the exact checked-out commit.
- On missing payout, distinguish no attributed block, immature block, balance below threshold, scheduled but unbroadcast payment, and a confirmed transaction.

## Report

Report the pool status, software repository and revision, platform, worker name, plan, intensity, accepted and rejected share counts, any attributed block or credit, and any explorer-confirmed payout. Keep each stage separate.
