# Mainnet archive mirror

The first-party mirror is published at `https://catecash.com/mainnet-archive/`. It preserves the upstream static HTML hierarchy and relative links while keeping the roughly 489 MB snapshot out of the website Git history and Docker image.

Every mirrored HTML page is stamped exactly once with the homepage's existing `GTM-NKVPL9H7` bootstrap. The transformation is idempotent, refuses an unexpected pre-existing tag, and is versioned independently from the upstream commit so an instrumentation change republishes the current snapshot. Validation checks every generated HTML file before upload and again on the host. It does not execute the pages or emit test page-view events.

The source of truth is `catecash/catecash-mainnet-archive`. A macOS LaunchAgent runs once every 86,400 seconds (24 hours). It fetches `main`, stages the immutable static snapshot on the production host through a dedicated forced-command SSH identity, updates `dist/mainnet-archive-release.json`, and pushes that small pinned revision to `catecash/website` `main`. An unchanged upstream commit is a no-op. The normal validated website deployment promotes only the staged archive commit named by the pushed website revision; staging alone never changes the live mirror.

The staging endpoint accepts only `has <commit>` and `stage <commit>`, uses a pinned host key, rejects special files and unexpected top-level paths, enforces the Cate Cash mainnet genesis, and cannot open a shell or forward connections. The production Caddy route serves `/mainnet-archive/` from an atomic `current` symlink. The website deploy rolls that symlink back if the website release fails.

The initial pinned snapshot is upstream commit `1cdbfee5ec305a6070a5352b6afea00329c61019`, through block 28,473.
