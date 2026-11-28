# Codex quick start: Catecash website

## Start with Codex

Open this repository as the Codex workspace and ask Codex to read `AGENTS.md` (if present), `README.md`, and this guide. Tell it your operating system, target network, and whether you want a local preview or a hosted instance. Let it inspect the current branch, available tools, and configuration before it changes anything. Ask it to report the commands it ran and the observed result.

## Credentials

Give Codex **paths and variable names**, never secret values in a prompt. Put API keys, RPC cookies, OAuth credentials, wallet material, and SSH keys in ignored local files or restricted host secret storage. If a service needs a secret, mount a read-only file from outside the Docker build context. Keep server-side secrets out of Git, image layers, build arguments, and container environment variables. Client API keys embedded in browser or mobile builds can be extracted by users; use only keys intended for public clients. Public payout and receiving addresses are configuration, not private keys. Have Codex check tracked and staged files for secrets before any commit or push.

## Install and verify

Static `dist/` is served by Caddy through `compose.yaml`. Read `README.md`, `AGENTS.md`, and `docs/deployment.md` before any release. For local review use a loopback preview and focused tests for changed routes.

## Configuration for this repository

The web container needs no key. Merch needs `PRINTIFY_API_KEY`, `MERCH_STRIPE_API_KEY`, and `STRIPE_WEBHOOK_SECRET`; the deploy flow reads a private operator `.env` and places values in restricted host files mounted read-only. The faucet uses public `TURNSTILE_SITE_KEY` plus private `TURNSTILE_SECRET_KEY` and `PAYOUT_TOKEN`; its signer also needs a dedicated wallet key and Zebra RPC cookie. Follow `faucet/README.md` for private host files and read-only mounts. Never expose a payout signer to the web image.

## Launch and monitor

Use `docs/deployment.md` dev → isolated test container → main promotion checks. The production script is `./deploy-host.sh HOST SSH_KEY` only when its entire copied bundle is approved. Verify hashes and public pages after deployment. Existing uncommitted `dist/` changes require careful isolation.

## Prompt to give Codex

> Read the deployment guide, prepare and test the exact website bundle in a local preview and isolated Caddy container, record hashes, then deploy the approved bundle and verify the public site.

Ask Codex to state the target repository, branch, network, and proposed changes before any push or hosted deployment. For production, have it follow the repository’s release runbook and verify the running instance after the change.
