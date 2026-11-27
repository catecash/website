#!/usr/bin/env bash
set -euo pipefail

server_ip="${1:?Usage: ./deploy-host.sh SERVER_IP [SSH_KEY_PATH]}"
ssh_key="${2:-$HOME/.ssh/cincobot_deploy_ed25519}"
site_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
env_source="$site_dir/../.env"
ssh_args=(-o BatchMode=yes -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -i "$ssh_key")

for name in PRINTIFY_API_KEY MERCH_STRIPE_API_KEY STRIPE_WEBHOOK_SECRET VALIDATOR_STANDARD_PRICE_ID VALIDATOR_EXPEDITED_PRICE_ID; do
  if ! grep -q "^${name}=." "$env_source"; then
    echo "Missing $name in workspace .env; merch checkout cannot be deployed." >&2
    exit 1
  fi
done

# This is an update script for the existing Catecash service on the shared host.
# Fail before copying files if the selected host is not that installation.
ssh "${ssh_args[@]}" "root@$server_ip" 'test -f /opt/catecash/compose.yaml && test -f /opt/catecash/Caddyfile'
tar -C "$site_dir" -cf - .dockerignore Caddyfile Dockerfile Merch.Dockerfile merch-server.mjs compose.yaml dist \
  | ssh "${ssh_args[@]}" "root@$server_ip" 'tar -C /opt/catecash -xf -'
ssh "${ssh_args[@]}" "root@$server_ip" 'install -d -m 0700 /opt/catecash/secrets'
for name in PRINTIFY_API_KEY MERCH_STRIPE_API_KEY STRIPE_WEBHOOK_SECRET VALIDATOR_STANDARD_PRICE_ID VALIDATOR_EXPEDITED_PRICE_ID; do
  secret_name="$(printf '%s' "$name" | tr '[:upper:]' '[:lower:]')"
  awk -v name="$name" 'index($0, name "=") == 1 { print substr($0, length(name) + 2); exit }' "$env_source" \
    | ssh "${ssh_args[@]}" "root@$server_ip" "umask 077; cat > /opt/catecash/secrets/$secret_name"
done
ssh "${ssh_args[@]}" "root@$server_ip" 'chown 1000:0 /opt/catecash/secrets/* && chmod 0400 /opt/catecash/secrets/*'

ssh "${ssh_args[@]}" "root@$server_ip" 'bash -s' <<'REMOTE'
set -euo pipefail
rm -f /opt/catecash/Agent.Dockerfile /opt/catecash/agent-server.mjs /opt/catecash/dist/agent.json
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
docker compose -f /opt/catecash/compose.yaml --project-directory /opt/catecash up -d --build --remove-orphans
docker compose -f /opt/catecash/compose.yaml --project-directory /opt/catecash ps
rm -f /opt/catecash/merch.env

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
