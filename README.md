# Catecash website

Static site in `dist/`, served by Caddy. It is separate from the Catecash Zebra development checkout in `../source/catecash-zebra`.

Catecash is a proposed fair-launch network with Equihash mining and ongoing rewards, and a goal of full Zcash feature parity. It is not live. The current concept and unresolved protocol decisions are documented in [vision.md](docs/vision.md) and [protocol-plan.md](docs/protocol-plan.md).

## Docker deployment

Run `./deploy-host.sh SERVER_IP SSH_KEY_PATH` from this directory to copy the site to the selected Ubuntu 24.04 x86 host, install Docker from its official apt repository if needed, and start a Caddy container on loopback port 8081. The existing host Caddy routes `catecash.com` and `www.catecash.com` to that container and manages public HTTPS. Run `docker compose up -d --build` from `/opt/catecash` for later changes. DNS for both names must point to the host, and inbound TCP ports 80 and 443 must be open.

No values from the workspace `.env` are needed inside the web container. The Hetzner API key is used only from the operator machine to manage hosting; do not copy `.env` to the server or add it to the image.

The page embeds `dist/catecash.css` in `dist/index.html` so its styles load even if a separate stylesheet request fails. Keep the embedded copy in sync when changing the CSS.
