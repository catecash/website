# Developer onboarding: website wallet release snapshot

This repository is a separate checkout of the Catecash website used for a wallet release. Its `origin` points to the same GitHub repository as the active `../website` checkout. Start with [README](README.md) and [CODEX.md](CODEX.md), then compare the branch and commit with `../website` before planning work.

## Working with Codex, step by step

Give Codex the exact wallet release change, target branch, affected pages or packages, and an observable acceptance check. Have it compare this snapshot with the active `../website` checkout and inspect both working trees before editing. Ask for an ordered list of small changes. Execute one change, run its focused test or browser check, and inspect the diff before moving to the next. Revisit the plan when a check fails. After the final step, review the full file set and package hashes against the request. Report commands, observed results, and unresolved release work.

Use a prompt such as: “Compare this snapshot with the active website, change [specific wallet release behavior], verify each small step, and show the final diff and checks. Preserve unrelated files.”

## Local work

Run `git status --short`, `git branch --show-current`, and `git remote -v` in this directory. Create a focused branch from the intended active base before editing. Keep changes to wallet release content scoped and update relevant documentation with behavior changes. Use ignored local files for credentials and wallet material.

Run the applicable Node tests for changed routes, including `node --test paper-wallet.test.mjs` or `node --test merch-server.test.mjs`. Check `docker compose config --quiet` with local placeholder secret files when changing Compose. Review rendered pages, download links, checksums, and browser wallet packages before a release.

## Naming conventions

Follow the conventions of the active [website](../website/DEVELOPER_ONBOARDING.md) when moving a change forward. Use semantic HTML, descriptive asset names, and the existing route and CSS naming patterns.

## Review and promotion

Open a pull request with the changed files, test evidence, package hashes, and rollout plan. The active website checkout contains the current [deployment procedure](../website/docs/deployment.md). Complete its dev → test → main checks and confirm the approved file set before any deployment to `catecash.com`. Deploy the reviewed active checkout, since this snapshot may have older deployment instructions.

Follow the workspace [GitHub push and secret rules](../AGENTS.md) for every Catecash push. Confirm the shared remote and target branch, verify the remote commit afterward, and post the required PR or commit update.
