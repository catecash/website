# Website deployment: dev → test → main

Read this document before changing the live website. Run Git commands from `website/`; the workspace root is not a Git repository. The website's dev, test, and main stages are separate from the devnet, testnet, and mainnet **wallet network choices** on the paper-wallet page. `../utilities/PROMOTION.md` is for miner payout rotation, not website releases.

There is currently one documented public website host: `catecash.com` on `cincobot-web`. No separate dev or test website host is configured. Until one exists, use a local development preview followed by an isolated test container. Describe those stages accurately; do not claim that a change ran on a remote test site.

## 1. Dev: prepare the exact change

1. Inspect `git status --short`, the relevant diff, the production files, and any active worktree. Identify exactly which files belong in the release. Unrelated or uncommitted changes must stay out of the deployment bundle.
2. Run focused checks for the changed code. For paper-wallet work, run `node --check dist/paper-wallet/wallet.js` and `node --test paper-wallet.test.mjs` from `website/`.
3. Preview the page locally over `localhost` and verify the behavior being changed. For the paper wallet, generate a fresh address for each of devnet, testnet, and mainnet candidate. Confirm that the displayed public address matches the page title, that Print / Save as PDF suggests that address as the filename, and that Clear restores the normal title. Do not fund preview keys.
4. Record SHA-256 hashes of the exact files to promote, using `shasum -a 256 FILE...` on macOS. If a page references a versioned script or stylesheet, include its cache version change in the bundle.

## 2. Test: run the same bundle in isolation

1. Build the approved bundle with the production `Dockerfile` and `Caddyfile` in a temporary directory or isolated worktree. Do not build from a dirty tree containing unrelated changes. Keep secrets and ignored files out of the Docker build context.
2. Run the candidate Caddy image on a loopback port, then inspect its served HTML, JavaScript, headers, and visible page behavior. For paper-wallet changes, repeat the three wallet-network checks and the PDF filename check in a browser. Check that the private key appears only in the intended reveal or print flow.
3. Compare the served files' hashes to the dev bundle. Save the test results and hashes with the deployment notes. Stop the test container after verification.

If the isolated test cannot be run or fails, do not promote to main. Report the missing gate and resolve it before deploying. A source test alone does not count as the test stage.

## 3. Main: deploy and verify

1. Re-read the proposed diff and recorded dev/test results. Confirm the target host and current production files; back up the files that will be replaced. Compare production hashes with the expected baseline before writing.
2. Deploy **only the tested bundle**. `deploy-host.sh` copies all of `dist/` plus server and Compose files, and rebuilds services; use it only when that whole set is approved. For a smaller change, transfer only its approved files and rebuild only the affected web container. Do not copy workspace `.env`, keys, or secret files into a build context.
3. Confirm the running container serves the same file hashes as the tested bundle. Check the public `https://catecash.com/` routes, status, headers, and behavior after the change. For a paper-wallet change, confirm the public page loads the updated script and perform the filename check in a browser. If verification fails, restore the backup and rebuild the affected container.
4. Report which dev and test checks passed, what reached main, and any remaining limitation. Do not describe a direct production deploy as a completed promotion.

## Automatic main deployment

Every push to `main` runs `.github/workflows/deploy-production.yml`. The workflow repeats source checks and an isolated production-image test before it deploys. Deployments are serialized. A locked host timer detects when validation has succeeded for the exact current `main` commit, downloads that immutable source archive over HTTPS, packages only `dist/`, and invokes the fixed host-side deployment command. GitHub Actions waits for the resulting public commit marker before running the production smoke checks. The host-side command accepts only a hash-verified static website bundle, backs up the currently managed files, builds the candidate image before changing production, and recreates only the Compose `web` service with `--no-deps`. It verifies that the merch container and the production presence or absence of Catedenity are unchanged.

The host keeps a manifest of the previously deployed `dist/` files. A run stops if any managed production file differs from that baseline, which prevents an unreviewed production overlay from being silently overwritten. The host's existing `Dockerfile` and `Caddyfile` are reused for the production build and are not replaced; changes to either require a separately reviewed infrastructure release and baseline reconciliation. Files outside the managed manifest, Compose configuration, secrets, volumes, faucet deployments, and other services are not changed. The host publishes `/.well-known/catecash-deployment.txt` from its fixed deploy command; Actions requires it to match the pushed commit before checking the public home, Agents, Skills, and five Markdown skill routes. No GitHub deployment credential is required.

The manual `deploy-host.sh` remains an operator recovery tool for a deliberately approved full-stack release. It is not used by the automatic workflow because it transfers operator-only service secrets and rebuilds multiple services.

## Previous direct deployment

On 2026-11-26, the paper-wallet PDF filename change went directly to main after source tests and file-hash verification. It did **not** pass through the dev and test stages above. The public HTML and JavaScript hashes matched the deployed files, but an isolated test container and browser PDF filename check were not recorded.
