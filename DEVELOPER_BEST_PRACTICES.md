# Developer best practices: website wallet release snapshot

Read [Catecash developer best practices](https://github.com/catecash/.github/blob/main/docs/DEVELOPER_BEST_PRACTICES.md) first. Ask the coding agent for the full task list, review and split vague tasks into atomic leaves, and execute the approved dependency tree. For any build or test, instruct the agent to start it without active monitoring. The developer will prompt a result check; that check reports only passed, failed, or still running and triggers no follow-up action.

## Project checks

Review the changed pages and links locally. Follow the active website checkout’s [deployment procedure](../website/docs/deployment.md) for release verification.

## Review and release

Treat this checkout as a release snapshot. Record package hashes and the approved file set before promotion; deploy from the reviewed active website checkout.

## Naming

Follow the conventions of the active [website](../website/DEVELOPER_ONBOARDING.md) when moving a change forward. Use semantic HTML, descriptive asset names, and the existing route and CSS naming patterns.

Use the shared [repository naming conventions](https://github.com/catecash/.github/blob/main/docs/REPOSITORY_NAMING.md). The shared naming document will be expanded as new conventions are defined. Read local `AGENTS.md` and `CONTRIBUTING.md` when present before editing.
