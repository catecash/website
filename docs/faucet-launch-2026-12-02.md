# Faucet launch release — 2026-12-02

## Scope

This release records the live devnet, testnet, and mainnet faucet state; updates the homepage network cards; and versions the web-host and testnet-edge networking needed to reproduce the deployment. It does not contain Turnstile secrets, payout tokens, wallet keys, ledgers, or machine-local credentials. Runtime disabled and unavailable messages remain unchanged so future maintenance and insufficient-funds states are reported honestly.

Public entry points:

- Devnet: `https://catecash.com/faucet/devnet/`
- Testnet: `https://catecash.com/faucet/testnet/`
- Mainnet: `https://faucet.catecash.com/`

Before the source release, each network completed one real public 0.1 CATE claim through its production page, Turnstile, web ledger, private signer route, signer ledger, and chain:

- Devnet: `c6d384928ba724e116364b189abd10dbd50dc2688d08a3626b8dcd906334f70c`
- Testnet: `6cefe29f1cd2f750f7a2a5dee77e54ef2eea6dbef7023ec16708d5c69b53116f`
- Mainnet: `af6dcba1a36b7d01ad2ad67998e1d40dab97538885e0821ae260ec6713880376`

## Dev and isolated test results

- `npm test` in `faucet/`: 11/11 passed.
- `git diff --check`: passed.
- `node --check dist/main.js`: passed.
- `node --check dist/paper-wallet/wallet.js`: passed.
- `python3 scripts/check-discovery.py`: validated 20 sitemap URLs and 17 canonical HTML routes.
- `docker compose -f faucet/compose.yaml config --quiet`: passed.
- Both Caddy examples validated with Caddy 2.10.2; the testnet edge validation used a temporary self-signed certificate only for configuration loading.
- The production website image and faucet image built successfully.
- The isolated production website image served the homepage, Agents, Skills, and all five public skill Markdown routes. The rendered homepage contained all three new live faucet labels.
- `scripts/build-release-bundle.sh` produced a release whose `dist.sha256` matched every file copied from the isolated production container.

## Approved source files and hashes

```text
becccf8fab6af56781969a2c8174b65aeb514cfa2bcd6b0f15370aaae3c7069a  README.md
b38b788afe54b1b1e074a47b03bf47ec49b635d838a815c514a82ebb5fecd2e2  dist/index.html
f2e2b4ef54b1515b047a9e6c7b34492b789f1256ee43d51ea66a426a1d75ad07  faucet/README.md
f780b9c41ef245b12fd9087b5e49b59e9b1b5bf09d9b8611f701ba2aacbd2d24  faucet/Caddyfile.host.example
2cb761661c32a96f200bd4d8186dabe6949497ba38c4f7b26bd7feb255fd6981  faucet/compose.yaml
4eb9230af9e19ddc24334132e24af6c5dc29751b0231d021e27a00a74e23a09e  faucet/payout/Caddyfile.testnet-edge.example
56330f5d6c7353e41be37f50f68660ec03f5b629553086719944e7b61c734562  faucet/payout/catecash-testnet-edge.service.example
aee151310efed98e65405a8c797c49e73d2b92e33a55f72984dd65931d59e4e5  faucet/payout/catecash-testnet-caddy-renew-hook.example
```

The automatic production workflow deploys only the tested `dist/` bundle. The host-network Compose change was already installed and verified independently on the faucet web host; this release makes that deployed configuration reproducible in source. The remaining files are documentation and operator examples and do not alter live credentials or ledgers.
