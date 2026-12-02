# Catedenity demo

The `/catedenity/` page uses this service at `/api/catedenity/*`. It signs in with an injected Ethereum wallet and saves one profile per wallet. Handles are unique without regard to case. Bios accept Unicode text up to 140 visible characters.

Run locally with `SITE_ORIGIN=http://localhost:8081 PROFILE_FILE=./data/profiles.json node server.mjs` and serve the `dist` directory through the site Caddy configuration. The server keeps challenges and sessions in memory, so restarts require signing in again. Profiles are persisted in the mounted `/app/data` volume.

This demo supports EOA signatures. It does not support contract wallets or Catecash wallet login. The profile API has no moderation or recovery workflow yet.
