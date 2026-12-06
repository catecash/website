# Catecash project plan

**Updated December 6, 2026.** These are rough working targets, not promised public launch dates. We are aiming for daily progress and short review cycles. A target means a demonstrable result by that date; new public trading stays disabled until the relevant recovery, security, and network checks pass.

| Workstream | Current position | Next target | Rough date (Pacific) |
| --- | --- | --- | --- |
| Catecash network and release | Private candidate chain, mining, explorer, and wallet gateway are running. Public mainnet release gates remain open. | Close the live supply boundary, wallet recovery, public testnet, independent review, and launch decision checklist. | Evidence review Dec 2–4; release decision Dec 5–6 |
| Wallets and website | Browser swap UI and iOS mainnet beta exist; the website has a swap information page. | Rehearse funded restore, send, swap recovery, and clear wallet/site status messaging. | Dec 2–4 |
| CATE-20 tokens | Fixed-supply v3 tokens are inscription assets interpreted by independent relays; no live token launch is claimed. A v3 deploy has 42 billion display units with 8 decimals and no later mint. | Verify wallet-agnostic deploy/transfer replay, ticker collision, nonce, invalid-record and reorg behavior on devnet, then testnet. Keep ordinary CATE-20 validity out of node consensus. | Gate-driven; no public date |
| Token launchpad | [Conceptual architecture](https://github.com/catecash/catecash-launchpad/blob/main/docs/architecture-and-boundaries.md) selects CATE-20 ↔ node-valid wCATE ↔ native CATE. Historical direct-native-pair CATL drafts are inactive. No wrapper or swap is live. | Specify and review the [node wrapper plan](https://github.com/catecash/zebra/blob/main/docs/catecash/wcate-node-consensus-plan.md): native reserve, owned wCATE, atomic WRAP/UNWRAP, conservation, activation and reorgs. Separately solve atomic wCATE/CATE-20 swap settlement. Only then build wallet creator and swap flows. | Design and security gates; no activation date |
| NFTs and NFT launchpad | Solana escrow code has an NFT asset mode, but the timed and NFT network rehearsals remain open. A Catecash-native NFT format is not yet specified. | Rehearse a standard NFT mint and escrow lifecycle on Solana Devnet; define the first creator flow and metadata rules, then show a Devnet mint/list/transfer demo. | Solana rehearsal Dec 3; creator demo Dec 6–7 |
| Fixed CATE ↔ Catecoin swap | A Solana Mainnet program and bounded escrow test exist, but the asset is disabled for new orders. The browser wallet has swap flows without a completed live CATE-side swap. | Complete end-to-end devnet CATE lock, claim, refund, restart, and outage drills; review the program and wallet recovery before a bounded public-chain trial. | Devnet Dec 3–4; review and trial decision Dec 5–6 |
| DEX swap | The current CATE ↔ Catecoin exchange is a separate fixed-rate cross-chain product. The draft CATE-20 DEX supports two v3 assets, not distinct node-valid wCATE. | Design explicit wCATE integration, pricing and liquidity, node-verifiable ownership transfer, cross-layer atomicity, fees, conflicts, reorgs and recovery before a funded local or testnet swap. | Gate-driven; no swap demo or release date |

## Release checkpoints

- **December 2:** token devnet cycle and network evidence review underway.
- **December 4:** wallet and fixed-rate swap devnet recovery paths demonstrated; token testnet results recorded.
- **December 6:** review network and fixed-rate swap release evidence. Token launchpad, wCATE, and wCATE/CATE-20 trading remain design work with no activation date.
- **Next design gate:** freeze the conceptual and logical node-valid WRAP/UNWRAP protocol, including reserve conservation, spend/burn proofs, and atomic transaction rejection; then review exact wire rules and network activation.
- **Separate swap gate:** specify and independently test atomic wCATE/CATE-20 movement and recovery before any funded local or testnet demonstration.

The NFT launchpad's first target is standard Solana NFTs supported by the existing escrow. Catecash-native NFTs require a separate protocol decision. The selected Catecash launchpad route uses node-validated wCATE as the bridge between native CATE gas and independently interpreted CATE-20 tokens; it is not implemented. The fixed 100 Catecoin : 1 CATE swap remains its own release path. Each public release needs independently checked balances and settlement, restart and refund recovery, and review of code handling funds.
