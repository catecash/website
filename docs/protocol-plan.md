# Catecash protocol plan

**Status:** proposed consensus blueprint. These parameters are not active in Zebra. No Catecash chain or network launch has been verified.

## Target parameters

1. Start an independent chain from the Zebra codebase, with its own genesis state, chain identifiers, address/network prefixes, peer discovery, and upgrade schedule.
2. Replace the inherited proof-of-work and issuance rules with Scrypt mining and merged mining (AuxPoW), a 60-second target block interval, and a fixed subsidy of 10,000 CASH per publicly mineable block.
3. Continue that subsidy without halving, a scheduled end date, or a maximum cumulative supply. At the target block rate, this implies approximately 1,440 blocks and 14.4 million new CASH per day, or 5.256 billion new CASH per 365-day year. Actual issuance varies with block production.
4. Pay transaction fees to miners separately from the subsidy. Set no spendable premine or reserved founder, team, or foundation allocation; 100% of newly issued coins go to miners. Document the genesis and reward rules so the public can verify the launch distribution.
5. Aim for full Zcash feature parity on the new network. Define the parity checklist and test shielded and transparent transactions, transaction validation, wallet integration, viewing capabilities, and network upgrades before claiming completion.

## Dogecoin-style consensus targets

| Parameter | Catecash target |
| --- | --- |
| Consensus and proof of work | Scrypt PoW |
| Target block interval | 60 seconds |
| Difficulty adjustment | Every block, using DigiShield |
| Difficulty retargeting | Enabled |
| Merged mining | AuxPoW, compatible with Litecoin and other suitable Scrypt parent chains |
| Coinbase maturity | 240 blocks (about four hours at the target rate) |
| Mainnet minimum-difficulty exception | Disabled |
| Upgrade method | Hard forks for incompatible changes; miner-signaled soft forks where the rule supports signaling |
| Miner signaling window | 10,080 blocks (about seven days at the target rate) |
| Versionbits activation threshold | 9,576 signaling blocks per window (95%) for deployments configured to use this rule |

The target is Dogecoin's current mainnet-style behavior, not its historical activation heights or chain identity. DigiShield should use the previous block's target and timestamp, a one-block 60-second timespan, amplitude filtering, bounded adjustment, and a chain-specific proof-of-work limit. Specify compact-target rounding and genesis/early-block behavior in test vectors before implementing it. The 10,080-block signaling window applies only to explicitly configured deployments; it does not activate every network upgrade automatically. Assign Catecash its own AuxPoW chain ID and define the parent coinbase commitment, Merkle proofs, header format, activation height, and legacy-block policy before accepting merged-mined blocks. Parent-chain compatibility means a suitable Scrypt miner or pool can produce valid parent proof; it does not imply Litecoin validates Catecash blocks.

Zebra currently parses Zcash block headers with an Equihash solution, checks Equihash proof of work, uses Zcash's difficulty algorithm and upgrade heights, and enforces 100-block transparent coinbase maturity. None of the targets in this table can be enabled safely by a configuration file alone. Introduce a distinct Catecash network and header/PoW validation path, then make each rule network-specific so existing Zcash validation remains correct.

## Decisions still required

- DigiShield arithmetic and test vectors, initial difficulty and proof-of-work limit, and exact AuxPoW serialization, chain ID, parent proof, and activation rules.
- Final genesis data, launch time, network ports, peer seeds, and chain identifiers.
- Fee policy and any reward-activation exceptions.
- Address formats, wallet compatibility, and upgrade activation rules.
- Which upgrades use versionbits signaling, their bit numbers, start/timeout conditions, and whether the 95% threshold is appropriate for each.
- Public governance and stewardship process for a 100% community-owned project.
- Testnet criteria, independent security review, and launch readiness gates.

Changing Zebra's consensus and proof-of-work rules while preserving Zcash privacy features is substantial engineering work. A source fork and a website do not make a functioning independent chain. The implementation should be reviewed and tested before any testnet or mainnet claim.

## Acceptance evidence for a fair launch

- Published source and reproducible builds before public mining begins.
- Genesis and first blocks show no spendable premine or reserved allocation.
- Consensus tests enforce the published subsidy, fee allocation, Scrypt proof of work, per-block DigiShield targets, 240-block maturity boundary, mainnet minimum-difficulty policy, signaling windows, and AuxPoW rules.
- Public testnet demonstrates mining, synchronization, shielded and transparent transactions, wallet recovery, and chain reorganizations.
- Security review findings and fixes are published before a production launch decision.

Reference parameters are documented in [Dogecoin Core mainnet chain parameters](https://github.com/dogecoin/dogecoin/blob/master/src/chainparams.cpp) and its [DigiShield and AuxPoW validation](https://github.com/dogecoin/dogecoin/blob/master/src/dogecoin.cpp); the privacy model is documented in [Zcash's address guide](https://zcash.readthedocs.io/en/master/rtd_pages/addresses.html). These references describe upstream systems, not a completed Catecash implementation.
