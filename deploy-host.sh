#!/usr/bin/env bash
set -euo pipefail

server_ip="${1:?Usage: ./deploy-host.sh SERVER_IP [SSH_KEY_PATH]}"
ssh_key="${2:-$HOME/.ssh/armenmerikyan}"
site_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ssh_args=(-o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -i "$ssh_key")

ssh "${ssh_args[@]}" "root@$server_ip" 'mkdir -p /opt/catecash'
tar -C "$site_dir" -cf - Caddyfile Dockerfile compose.yaml dist \
  | ssh "${ssh_args[@]}" "root@$server_ip" 'tar -C /opt/catecash -xf -'

ssh "${ssh_args[@]}" "root@$server_ip" 'bash -s' <<'REMOTE'
set -euo pipefail
if ! docker compose version >/dev/null 2>&1; then
  apt-get update
  apt-get install -y ca-certificates curl
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  cat > /etc/apt/sources.list.d/docker.sources <<'SOURCES'
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: noble
Components: stable
Architectures: amd64
Signed-By: /etc/apt/keyrings/docker.asc
SOURCES
  apt-get update
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable --now docker
fi
docker compose -f /opt/catecash/compose.yaml --project-directory /opt/catecash up -d --build
docker compose -f /opt/catecash/compose.yaml --project-directory /opt/catecash ps

if ! grep -q '^catecash.com, www.catecash.com {' /etc/caddy/Caddyfile; then
  cp /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.before-catecash.$(date +%Y%m%d%H%M%S)"
  cat >> /etc/caddy/Caddyfile <<'CADDY'

catecash.com, www.catecash.com {
    encode zstd gzip
    reverse_proxy 127.0.0.1:8081
}
CADDY
  caddy validate --config /etc/caddy/Caddyfile
  systemctl reload caddy
fi
REMOTE
