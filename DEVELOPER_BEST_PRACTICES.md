# Developer best practices: website

Read [Catecash developer best practices](https://github.com/catecash/.github/blob/main/docs/DEVELOPER_BEST_PRACTICES.md) first. Ask the coding agent for the full task list, review and split vague tasks into atomic leaves, and execute the approved dependency tree. For any build or test, instruct the agent to start it without active monitoring. The developer will prompt a result check; that check reports only passed, failed, or still running and triggers no follow-up action.

## Project checks

Run the relevant `*.test.mjs` and `test_*.py` checks, then verify the rendered pages and links for changed routes.

## Review and release

Before deployment, complete the dev → test → main checks in `docs/deployment.md`, record file hashes, and confirm only approved files reach main.

## Naming

Use semantic HTML and descriptive `kebab-case` names for new routes and static assets. Match existing CSS classes and JavaScript module names in the touched directory. Keep network labels, URLs, and wallet download names consistent across pages.

Use the shared [repository naming conventions](https://github.com/catecash/.github/blob/main/docs/REPOSITORY_NAMING.md). The shared naming document will be expanded as new conventions are defined. Read local `AGENTS.md` and `CONTRIBUTING.md` when present before editing.
