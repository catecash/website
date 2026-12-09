#!/usr/bin/env bash
set -euo pipefail

base_url="${1:-https://catecash.com}"
repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT

routes=(
  /
  /agents/
  /skills/
  /skills/cate-cash-basics/SKILL.md
  /skills/cate-cash-pool-mining/SKILL.md
  /skills/cate-cash-gpu-mining/SKILL.md
  /skills/cate-cash-node-operator/SKILL.md
  /skills/cate-cash-source-guide/SKILL.md
  /mainnet-archive/
  /mainnet-archive/manifest.json
  /mainnet-archive/blocks/028/0028473.html
)

if [[ -f "$repo_dir/dist/mainnet-audit-release.json" ]]; then
  audit_report_id="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["report_id"])' "$repo_dir/dist/mainnet-audit-release.json")"
  audit_status="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["status"])' "$repo_dir/dist/mainnet-audit-release.json")"
  routes+=(/mainnet-audit/ "/mainnet-audit/${audit_report_id}/")
fi

for route in "${routes[@]}"; do
  curl --fail --silent --show-error --retry 5 --retry-all-errors \
    --output "$tmp_dir/response" "${base_url}${route}"
done

archive_commit="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["commit"])' "$repo_dir/dist/mainnet-archive-release.json")"
curl --fail --silent --show-error --retry 5 --retry-all-errors \
  --output "$tmp_dir/archive-commit" "${base_url}/mainnet-archive/.source-commit"
grep -Fxq "$archive_commit" "$tmp_dir/archive-commit"

curl --fail --silent --show-error --retry 5 --retry-all-errors \
  --output "$tmp_dir/home.html" "${base_url}/"
grep -Fq "What if cate cash took Dogecoin’s spot?" "$tmp_dir/home.html"
grep -Fq 'href="#faq">FAQ</a>' "$tmp_dir/home.html"
grep -Fq '/main.js?v=solana-archive-20261209' "$tmp_dir/home.html"
grep -Fq 'Solana rewards archive' "$tmp_dir/home.html"
grep -Fq 'Solana swap archive' "$tmp_dir/home.html"
curl --fail --silent --show-error --retry 5 --retry-all-errors \
  --output "$tmp_dir/main.js" "${base_url}/main.js?v=solana-archive-20261209"
grep -Fq 'function showFaqImmediately()' "$tmp_dir/main.js"

for route in earn swap verify wallet; do
  curl --fail --silent --show-error --retry 5 --retry-all-errors \
    --output "$tmp_dir/${route}.html" "${base_url}/${route}/"
  cmp "$repo_dir/dist/${route}/index.html" "$tmp_dir/${route}.html"
done

if [[ -n "${audit_report_id:-}" ]]; then
  if [[ "$audit_status" == completed_with_current_source_failure ]]; then
    audit_status_upper="COMPLETED WITH CURRENT-SOURCE FAILURE"
  else
    audit_status_upper="$(printf '%s' "$audit_status" | tr '[:lower:]' '[:upper:]')"
  fi
  grep -Fq 'href="/mainnet-audit/">Mainnet audit</a>' "$tmp_dir/home.html"
  curl --fail --silent --show-error --retry 5 --retry-all-errors \
    --output "$tmp_dir/audit-landing.html" "${base_url}/mainnet-audit/"
  cmp "$repo_dir/dist/mainnet-audit/index.html" "$tmp_dir/audit-landing.html"
  for route in /mainnet-audit/ "/mainnet-audit/${audit_report_id}/"; do
    curl --fail --silent --show-error --retry 5 --retry-all-errors \
      --output "$tmp_dir/audit.html" "${base_url}${route}"
    [[ "$(grep -Fc 'catecash-audit-analytics:gtm-nkvpl9h7-v1' "$tmp_dir/audit.html")" -eq 1 ]]
    [[ "$(grep -Fc 'googletagmanager.com/gtm.js?id=GTM-NKVPL9H7' "$tmp_dir/audit.html")" -eq 1 ]]
  done
  grep -Fq ">${audit_status_upper}<" "$tmp_dir/audit.html"
fi

for skill in \
  cate-cash-basics \
  cate-cash-pool-mining \
  cate-cash-gpu-mining \
  cate-cash-node-operator \
  cate-cash-source-guide; do
  curl --fail --silent --show-error --retry 5 --retry-all-errors \
    --output "$tmp_dir/${skill}.md" "${base_url}/skills/${skill}/SKILL.md"
  cmp "$repo_dir/dist/skills/${skill}/SKILL.md" "$tmp_dir/${skill}.md"
done

curl --fail --silent --show-error --retry 5 --retry-all-errors \
  --output "$tmp_dir/skills.html" "${base_url}/skills/"
grep -q '<h1>Skills' "$tmp_dir/skills.html"

curl --fail --silent --show-error --retry 5 --retry-all-errors \
  --output "$tmp_dir/sitemap.xml" "${base_url}/sitemap.xml"
cmp "$repo_dir/dist/sitemap.xml" "$tmp_dir/sitemap.xml"

for route in /faucet/devnet/ /faucet/testnet/; do
  curl --fail --silent --show-error --retry 5 --retry-all-errors \
    --output /dev/null "${base_url}${route}"
  grep -Fq "<loc>${base_url}${route}</loc>" "$tmp_dir/sitemap.xml"
done
