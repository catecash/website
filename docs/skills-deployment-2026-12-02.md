# Skills page deployment — 2026-12-02

## Scope

Add `/skills/`, five OpenClaw-compatible plain-text `SKILL.md` files, and a prominent link from `/agents/`. Update `sitemap.xml` and `llms.txt`. No application, wallet, merch, API, or server configuration files are changed.

## Source verification

- OpenClaw requirements checked against `https://docs.openclaw.ai/tools/creating-skills` and `https://docs.openclaw.ai/tools/skills` on 2026-12-02.
- cate cash procedures checked against the official `catecash/zebra`, `catecash/catecash-gpu-miner`, and `catecash/catecash-pc-gpu-miner` repositories and the live explorer and pool status endpoints.
- Live pool status during authoring reported `network: catecash-mainnet`, `ready: false`, and `payouts_enabled: false`. The skills require fresh status checks and do not hardcode readiness.
- Production `agents/index.html`, `sitemap.xml`, and `llms.txt` matched the clean `origin/main` checkout byte-for-byte before promotion. `/skills/` returned 404 before deployment.

## Dev checks

- `git diff --check`: passed.
- Custom SKILL.md validation: five files found; every directory matched its frontmatter `name`; names used lowercase letters, digits, and hyphens; required `name` and one-line `description` fields were present; every description was under 160 characters.
- OpenClaw execution was not run because the `openclaw` CLI is not installed on the deployment workstation. Validation was static against the official format and discovery rules.
- Local HTTP preview: `/agents/`, `/skills/`, and all five skill files returned 200 with expected content.
- Internal link check: all root-relative href targets across 17 HTML files existed.
- Browser automation was unavailable, so no visual browser screenshot was recorded. The page uses the existing `legal.css`, semantic headings, responsive grid CSS, and existing mobile header breakpoint.

## Isolated test

- Docker Desktop 29.10.1.
- Built the production `Dockerfile` and `Caddyfile` as `catecash-web-skills-test:local`.
- Ran the candidate on `127.0.0.1:8766`.
- Caddy returned 200 and `text/html; charset=utf-8` for `/skills/`.
- Caddy returned 200 and `text/markdown; charset=utf-8` for the skill files.
- The isolated container served all nine approved files byte-for-byte against the source checkout.
- The test container was stopped after verification.

## Approved file hashes

```text
1df6506fc3e095b3256c23d655d5aa58587abcdf252d889f0f515f862b383778  dist/agents/index.html
80b63e5f71fd9ee638153b09ff5c3b38039a00f6a917253d05633566915d083a  dist/skills/index.html
b68e1a52ada998123c53ce65f9b4c265e51ab6c9d2644412217d16c4cf1b31c0  dist/skills/cate-cash-basics/SKILL.md
dce96d9fee364db3ca733aa47cf1b5ab8dba178361c6d8d264ea6da4b641a658  dist/skills/cate-cash-pool-mining/SKILL.md
d4274b9c29ccefdb327997e259f5ba8d234d08d1c336b2dfe7197f180a52bd79  dist/skills/cate-cash-gpu-mining/SKILL.md
1fa7d4432a20d1b21eba20e0157f7d1ebe6c645e9c5de4ba5e1f8b403127de21  dist/skills/cate-cash-node-operator/SKILL.md
c2d7042d53a2eeb1a95b83351b206f492a24451f9796fbcbfb4f84e639ea253e  dist/skills/cate-cash-source-guide/SKILL.md
a4ed4d8ef5662c20191f6f07e0f2204cdd248b7a375b6ab0422570617cb11fc1  dist/sitemap.xml
d8c0f75066b211d73f2af01a276bf905f559f66cf60e1b46c4c38d3ed3830b30  dist/llms.txt
```

## Production promotion

Transfer only the nine approved files, preserving their paths under `/opt/catecash/dist/`. Back up replaced files first, rebuild only the `web` service, and verify public response hashes, routes, links, and content types against the table above.

Completed on 2026-12-02:

- GitHub `main` received source commit `b5af0bc` before deployment.
- The three replaced production files matched the recorded pre-deploy hashes. `/opt/catecash/dist/skills` did not exist before promotion.
- Backed up the replaced files at `/opt/catecash/backups/skills-b5af0bc-20261202`.
- Transferred only the nine approved files and rebuilt only the Compose `web` service with `--no-deps`.
- The rebuilt `catecash-web-1` container started successfully.
- Remote filesystem hashes and public HTTPS response hashes matched all nine approved hashes.
- Public `/agents/` included the header, callout, and footer links to `/skills/`.
- Public `/skills/` returned 200 with `text/html; charset=utf-8` and the `Skills` heading.
- Public skill files returned 200 with `text/markdown; charset=utf-8`; the five catalog links and downloads resolved.
