# Automatic website deployment and discovery audit — 2026-12-02

## Scope

Add a push-to-`main` GitHub Actions release for the static `catecash.com` web service. The release validates the exact source commit in an isolated production image and serializes production changes. A locked host timer observes the successful validation for the current `main` commit, downloads that immutable public source archive over HTTPS, packages only `dist/`, and invokes the fixed local deploy command. Actions verifies the resulting public commit marker and routes. The production Caddy and Docker configuration are retained rather than copied from GitHub, preserving the existing production routing overlay. The flow requires no GitHub deployment credential and does not transfer service secrets or rebuild the merch, Catedenity, faucet, wallet, pool, or other services.

Use the sitemap audit as the first automatic production release. The existing sitemap contained all 17 canonical HTML routes from `dist/`. All returned HTTP 200 and each declared the matching canonical URL. The audit also found the separately routed devnet and testnet faucet pages on `catecash.com`; both are public HTTP 200 pages and were not in the sitemap. This release adds those two same-origin routes to `sitemap.xml` and `llms.txt`. It also adds the playful line “What if cate cash took Dogecoin’s spot?” inside the homepage’s existing collapsed “Curious cat?” footer Easter egg. The line is deliberately speculative and does not change the site’s marketing or network-status claims.

The mainnet faucet is on the separate `faucet.catecash.com` origin. It is deliberately not placed in the `catecash.com` sitemap because sitemap URLs must belong to the sitemap's site. Its crawl files belong to the separately deployed faucet service and are outside this static web release. Structured JSON, skill Markdown, downloads, assets, and `/api/` endpoints are also deliberately excluded from the sitemap: they are supporting resources rather than canonical HTML pages, and `/api/` remains disallowed by `robots.txt`.

## Dev and isolated test

- `git diff --check` and Bash syntax checks passed.
- JavaScript syntax checks passed. The discovery validator found 19 same-origin sitemap URLs, including all 17 canonical static HTML routes and the two separately routed faucet pages.
- A loopback local preview returned HTTP 200 for the home, Agents, Skills, sitemap, robots, LLM discovery, and all five Markdown skill routes. Its sitemap bytes matched the source file.
- The production Dockerfile and Caddyfile built successfully in an isolated container. The same routes returned HTTP 200, and the container hashes matched the approved discovery files below. The container was stopped after verification.
- All 17 existing live sitemap URLs returned HTTP 200 with matching canonical declarations. The two faucet routes returned HTTP 200. Live `sitemap.xml`, `robots.txt`, and `llms.txt` returned HTTP 200 before the release.
- The production baseline matched all 146 Git-managed `dist/` files. The baseline check found a pre-existing production Caddy routing overlay, so Caddy and Docker configuration were explicitly excluded from automatic management and preserved.
- A restricted SSH deployment identity was tested, but GitHub-hosted runners could not reach the host's inbound SSH service. The final pull-based design removes that network dependency and requires no inbound CI credential.

Approved discovery-file SHA-256 hashes:

```text
724475b9f251c46315b87db50b1cb2dacf361a838cc77ebd2a1c9f51b88f0932  dist/index.html
ba6ab587df52dfadf051d7b28b0873674abe36bdfc48c4027c5a94c3dcfd60ae  dist/sitemap.xml
e7531f22df940cfe8e576d7855ff13355c4d644ef81b13e57c763737fe43f552  dist/llms.txt
```

## Production

The discovery change must be deployed only by the workflow triggered from `main`; do not copy it to production manually. Record the workflow run, deployed commit, public sitemap bytes, faucet route responses, Skills routes, and unchanged unrelated service container identities after the run completes.
