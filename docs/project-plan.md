# Catecash project plan

**Updated December 1, 2026.** These are rough working targets, not promised public launch dates. We are aiming for daily progress and short review cycles. A target means a demonstrable result by that date; new public trading stays disabled until the relevant recovery, security, and network checks pass.

| Workstream | Current position | Next target | Rough date (Pacific) |
| --- | --- | --- | --- |
| Catecash network and release | Private candidate chain, mining, explorer, and wallet gateway are running. Public mainnet release gates remain open. | Close the live supply boundary, wallet recovery, public testnet, independent review, and launch decision checklist. | Evidence review Dec 2–4; release decision Dec 5–6 |
| Wallets and website | Browser swap UI and iOS mainnet beta exist; the website has a swap information page. | Rehearse funded restore, send, swap recovery, and clear wallet/site status messaging. | Dec 2–4 |
| CATE-20 tokens | Binary deploy, mint, transfer writer and reorganization-aware indexer exist locally; no live token has launched. | Mine a full deploy → mint → transfer cycle on devnet, verify indexed balances, then repeat on testnet. | Devnet Dec 2; testnet Dec 3–4 |
| Token launchpad | CATE-20 provides the first token path; creator-facing launch flow is still to be built. | Ship a testnet creator flow for token parameters, fee preview, deployment, minting, status, and explorer links. Add supply and ticker validation. | Prototype Dec 4; testnet demo Dec 5–6 |
| NFTs and NFT launchpad | Solana escrow code has an NFT asset mode, but the timed and NFT network rehearsals remain open. A Catecash-native NFT format is not yet specified. | Rehearse a standard NFT mint and escrow lifecycle on Solana Devnet; define the first creator flow and metadata rules, then show a Devnet mint/list/transfer demo. | Solana rehearsal Dec 3; creator demo Dec 6–7 |
| Fixed CATE ↔ Catecoin swap | A Solana Mainnet program and bounded escrow test exist, but the asset is disabled for new orders. The browser wallet has swap flows without a completed live CATE-side swap. | Complete end-to-end devnet CATE lock, claim, refund, restart, and outage drills; review the program and wallet recovery before a bounded public-chain trial. | Devnet Dec 3–4; review and trial decision Dec 5–6 |
| DEX swap | The current CATE ↔ Catecoin exchange is a fixed-rate, whole-fill cross-chain swap. A variable-price DEX is separate work. | Define supported pairs, pricing/liquidity model, order matching or pool rules, custody boundaries, fees, and failure recovery; build a local trade demo after that design is frozen. | Design Dec 4; local demo Dec 7–8; testnet demo Dec 9–10 |

## Release checkpoints

- **December 2:** token devnet cycle and network evidence review underway.
- **December 4:** wallet and fixed-rate swap devnet recovery paths demonstrated; token testnet results recorded.
- **December 6:** decide which network, token launchpad, and fixed-rate swap components are ready for limited release. Keep any component with an open gate in test mode.
- **December 8:** NFT creator and DEX local demos, with the exact supported asset types and trade rules documented.
- **December 10:** DEX testnet demo target and a fresh public release decision for each product.

The NFT launchpad's first target is standard Solana NFTs supported by the existing escrow. Catecash-native NFTs require a separate protocol decision. The DEX target is a new variable-price product; the fixed 100 Catecoin : 1 CATE swap remains its own release path. Each public release needs independently checked balances and settlement, restart and refund recovery, and review of code handling funds.
