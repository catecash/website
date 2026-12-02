#!/bin/bash
set -euo pipefail

config="${CATECASH_ARCHIVE_CONFIG:-$HOME/Library/Application Support/Catecash Mainnet Archive Mirror/config.sh}"
# shellcheck source=/dev/null
source "$config"

state_dir="$HOME/Library/Application Support/Catecash Mainnet Archive Mirror"
transform_version=gtm-nkvpl9h7-v1
status_file="$state_dir/status"
lock_dir="$state_dir/run.lock"
mkdir -p "$state_dir"
if ! mkdir "$lock_dir" 2>/dev/null; then exit 0; fi
cleanup() { rmdir "$lock_dir" 2>/dev/null || true; }
trap cleanup EXIT
record() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" > "$status_file"; }
trap 'record "error line=$LINENO"' ERR

cd "$WEBSITE_CHECKOUT"
git fetch --quiet origin main
git checkout --quiet main
git merge --ff-only --quiet origin/main

if [[ ! -d "$ARCHIVE_GIT_DIR" ]]; then
  git clone --bare https://github.com/catecash/catecash-mainnet-archive.git "$ARCHIVE_GIT_DIR"
fi
git --git-dir="$ARCHIVE_GIT_DIR" fetch --quiet --prune origin main
commit="$(git --git-dir="$ARCHIVE_GIT_DIR" rev-parse --verify FETCH_HEAD)"
[[ "$commit" =~ ^[0-9a-f]{40}$ ]]
artifact_id="$commit-$transform_version"

ssh_opts=(-i "$ARCHIVE_DEPLOY_KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$ARCHIVE_KNOWN_HOSTS")
if ! ssh "${ssh_opts[@]}" "$ARCHIVE_DEPLOY_TARGET" "has $artifact_id"; then
  work_dir="$(mktemp -d "$state_dir/artifact.XXXXXXXX")"
  cleanup_artifact() { rm -rf "$work_dir"; }
  trap 'cleanup_artifact; cleanup' EXIT
  git --git-dir="$ARCHIVE_GIT_DIR" archive "$commit" \
    index.html README.html manifest.json ranges blocks .nojekyll |
    tar -x -C "$work_dir"
  python3 "$WEBSITE_CHECKOUT/scripts/stamp-archive-analytics.py" "$work_dir" --write
  python3 "$WEBSITE_CHECKOUT/scripts/stamp-archive-analytics.py" "$work_dir"
  COPYFILE_DISABLE=1 tar -C "$work_dir" -czf - index.html README.html manifest.json ranges blocks .nojekyll |
    ssh "${ssh_opts[@]}" "$ARCHIVE_DEPLOY_TARGET" "stage $artifact_id"
  cleanup_artifact
  trap cleanup EXIT
fi

tmp_manifest="$state_dir/mainnet-archive-release.json.new"
source_manifest="$state_dir/source-manifest.json.new"
git --git-dir="$ARCHIVE_GIT_DIR" show "$commit:manifest.json" > "$source_manifest"
python3 - "$commit" "$source_manifest" "$tmp_manifest" <<'PY'
import json, sys
with open(sys.argv[2]) as source:
    manifest = json.load(source)
out = {
    "source": "https://github.com/catecash/catecash-mainnet-archive",
    "commit": sys.argv[1],
    "artifact_id": sys.argv[1] + "-gtm-nkvpl9h7-v1",
    "transform_version": "gtm-nkvpl9h7-v1",
    "tip_height": manifest["tip_height"],
    "tip_hash": manifest["tip_hash"],
    "published_path": "/mainnet-archive/",
}
with open(sys.argv[3], "w") as target:
    json.dump(out, target, indent=2)
    target.write("\n")
PY

if ! cmp -s "$tmp_manifest" dist/mainnet-archive-release.json; then
  cp "$tmp_manifest" dist/mainnet-archive-release.json
  git add dist/mainnet-archive-release.json
  git commit -m "Publish mainnet archive $commit"
fi
if [[ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]]; then
  git push origin HEAD:main
  record "ok pushed archive=$commit website=$(git rev-parse HEAD)"
else
  record "ok unchanged archive=$commit website=$(git rev-parse HEAD)"
fi
