---
name: cate-cash-node-operator
description: Build the cate cash Zebra node and run a safe two-node local devnet rehearsal with separated state, RPC, and keys.
homepage: https://github.com/catecash/zebra
---

# cate cash node operator

Use this skill for node setup and local devnet rehearsals. Do not imply that the public can peer with the privately operated mainnet or testnet.

## Choose the environment

1. Default learning and validation work to a fresh local `catecash-devnet` rehearsal.
2. Treat testnet as a private rehearsal network unless current operator documentation grants access.
3. Treat mainnet P2P and RPC as private operator infrastructure. A public explorer, wallet gateway, or mining pool does not imply public node access.
4. Before any non-local operation, read the current `mainnet-checklist.md`, `mainnet-runbook.md`, network contract, and deployment notes under https://github.com/catecash/zebra/tree/main/docs/catecash. Report open gates and contradictions.

## Prepare a local devnet payout key

From a trusted checkout of https://github.com/catecash/zebra, create a private directory outside the repository and run the documented key example:

```sh
mkdir -m 700 -p ~/.catecash/devnet
cargo run -p zebra-chain --example catecash_miner_key -- \
  --network devnet \
  ~/.catecash/devnet/miner-key.json
```

Show only the public transparent P2PKH address. Never reveal the WIF. Back up the private file before mining and never copy it to the node server. The command refuses to overwrite an existing file; do not work around that safeguard.

## Run the two-node rehearsal

1. Inspect `configs/catecash-devnet-peer.toml` and `configs/catecash-devnet-miner.toml` in the checked-out revision.
2. Replace the miner config's sample `mining.miner_address` with the user's public devnet payout address. The sample address has no known private key.
3. Confirm both configs bind P2P and RPC to loopback and use separate fresh state directories.
4. Build the internal miner and start the peer:

```sh
cargo build -p zebrad --features internal-miner
target/debug/zebrad -c configs/catecash-devnet-peer.toml start
```

5. In a second terminal, start the miner:

```sh
target/debug/zebrad -c configs/catecash-devnet-miner.toml start
```

6. Query `getpeerinfo`, `getblockchaininfo`, and `getblockhash` on the documented loopback RPC ports. Confirm both nodes report `catecash-devnet`, the same genesis, and the same growing tip. Compare the expected devnet genesis with the current versioned network contract, not with remembered text.
7. Stop the miner with Ctrl-C after the bounded rehearsal. The peer should retain accepted blocks. Use new state directories for a fresh run.

## External GPU miner option

Use the platform's official GPU miner only after the node is synchronized and its network and payout are verified. Run the miner preflight against loopback RPC and pass the cookie file path without exposing its contents. A block is accepted only when the node reports the accepted height and hash.

## Safety and reporting

- Never reuse devnet keys, addresses, genesis, ports, configs, or state on testnet or mainnet.
- Keep RPC authenticated and restricted. Do not expose loopback rehearsal ports.
- Stop on network, genesis, branch, or payout mismatch.
- Record the Zebra commit, config paths, state directories, network, genesis, peer count, heights, tip hashes, accepted block if any, and shutdown state.
- Describe a two-node loopback run as a local development rehearsal, not a resilient public network or production deployment.
