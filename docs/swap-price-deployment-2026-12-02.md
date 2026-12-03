# Swap price reference deployment — 2026-12-02

## Scope

The public swap page now requests the official Solana Catecoin mint's token-pairs response from DEX Screener and displays:

- the valid exact-base-mint USD quote;
- a native CATE estimate calculated at exactly 100 times that quote and labeled “Implied at the proposed 100:1 rate”;
- a DEX Screener source link; and
- a checked-at retrieval time that is explicitly not described as a last-trade time.

The official mint remains `4kShvfhLCUbNHbiG1PoYyi5e318jrUBtj3HSxqtRpump`. The client accepts only `chainId: solana`, that exact base mint, and a finite positive USD quote. It does not require a liquidity field and does not claim liquidity, depth, slippage, executable size, continuous updates, or swap availability. Bad, missing, wrong-chain, wrong-mint, or nonpositive data produces a visible unavailable state. The existing notice that new Mainnet orders are disabled is unchanged.

## Dev and isolated test results

- Five focused Node tests passed: exact chain/mint filtering, absent-liquidity handling, malformed-data rejection, exact 100× arithmetic, and rendered unavailable state.
- The live DEX Screener endpoint returned one exact Solana base-mint pair during testing. Its valid USD quote produced a native estimate exactly 100 times larger. The response did not report liquidity.
- A local browser and the isolated production Caddy image both fetched and rendered the source quote, derived estimate, source link, and retrieval-time label.
- The production image served `/swap/`, `/swap/price.mjs`, the homepage, Agents, Skills, and all five skill Markdown routes.
- `git diff --check`, JavaScript syntax checks, and `scripts/check-discovery.py` passed; discovery validated 20 sitemap URLs and 17 canonical HTML routes.
- `scripts/build-release-bundle.sh` produced a release whose `dist.sha256` matched every file copied from the isolated production container.

## Approved source files and hashes

```text
a0adac1281560d978016d750661ff19f97cea9980dde93e3a0573294d2120385  dist/swap/index.html
1b6b6f82af4cc0f8e4a5c9910c1125e058890f729a55e3f2a276412806b3e951  dist/swap/price.mjs
acb6dec0980cc3859de3c4e43ea5eeddb699e6dde91ec580a3c14b127a943175  swap-price.test.mjs
```

The repository's automatic `main` workflow is the only production publication path for this release. No wallet, swap-order, bridge, faucet, credential, or funding state is changed.
