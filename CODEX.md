# Codex quick start: website wallet release snapshot

## Start with Codex

Open this repository as the Codex workspace and ask Codex to read `AGENTS.md` (if present), `README.md`, and this guide. Tell it your operating system, target network, and whether you want a local preview or a hosted instance. Let it inspect the current branch, available tools, and configuration before it changes anything. Ask it to report the commands it ran and the observed result.

## Credentials

Give Codex **paths and variable names**, never secret values in a prompt. Put API keys, RPC cookies, OAuth credentials, wallet material, and SSH keys in ignored local files or restricted host secret storage. If a service needs a secret, mount a read-only file from outside the Docker build context. Keep server-side secrets out of Git, image layers, build arguments, and container environment variables. Client API keys embedded in browser or mobile builds can be extracted by users; use only keys intended for public clients. Public payout and receiving addresses are configuration, not private keys. Have Codex check tracked and staged files for secrets before any commit or push.

## Install and verify

This is a separate Git checkout containing a website release snapshot. Read its `README.md` and when available, compare its files with the canonical `../website` checkout before preparing a new release.

## Configuration for this repository

The snapshot includes merch and faucet components. Merch uses `PRINTIFY_API_KEY`, `MERCH_STRIPE_API_KEY`, and `STRIPE_WEBHOOK_SECRET`. Faucet uses public `TURNSTILE_SITE_KEY` plus private `TURNSTILE_SECRET_KEY`, `PAYOUT_TOKEN`, a dedicated signer key, and a Zebra RPC cookie. Use external read-only secret mounts as documented in its README and `faucet/README.md`. Keep local `.env`, OAuth, Stripe, Printify, and signer values out of Git and images.

## Launch and monitor

Use the canonical `../website/docs/deployment.md` dev → test → main procedure for catecash.com. Do not assume this snapshot is current. Identify the exact approved bundle and compare it with the canonical site before running this checkout’s deploy script.

## Prompt to give Codex

> Compare this release snapshot with the canonical website, identify the exact wallet files to publish, run the website promotion checks, and report the hashes and live verification.

Ask Codex to state the target repository, branch, network, and proposed changes before any push or hosted deployment. For production, have it follow the repository’s release runbook and verify the running instance after the change.
