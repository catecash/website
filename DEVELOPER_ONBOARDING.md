# Developer onboarding: website

## Start here

This repository contains the catecash public website. Start with [README](README.md) for the current behavior and operating instructions. Read any local `AGENTS.md`, `CONTRIBUTING.md`, `CODEX.md`, and security guidance before changing code. This workspace contains independent Git repositories; run Git commands inside this repository.

Read [README](README.md) and [docs/deployment.md](docs/deployment.md). Use the local container flow in [compose.yaml](compose.yaml) for service changes.

## Shared development workflow

Follow the [Catecash development workflow](https://github.com/catecash/.github/blob/main/docs/DEVELOPMENT_WORKFLOW.md) for project item selection, solution and step planning, parallel work, verification, pushes, and status updates. Apply the repository-specific checks and release instructions below.

## Local verification

Run the relevant `*.test.mjs` and `test_*.py` checks, then verify the rendered pages and links for changed routes.

## Naming conventions

Use semantic HTML and descriptive `kebab-case` names for new routes and static assets. Match existing CSS classes and JavaScript module names in the touched directory. Keep network labels, URLs, and wallet download names consistent across pages.

## Review and release

Before deployment, complete the dev → test → main checks in `docs/deployment.md`, record file hashes, and confirm only approved files reach main.
