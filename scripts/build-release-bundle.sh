#!/usr/bin/env bash
set -euo pipefail

output_dir="${1:?Usage: scripts/build-release-bundle.sh OUTPUT_DIR}"
repo_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -e "$output_dir" ]]; then
  echo "Output directory already exists: $output_dir" >&2
  exit 1
fi
install -d -m 0700 "$output_dir/stage"
cp -R "$repo_dir/dist" "$output_dir/stage/dist"

(
  cd "$output_dir/stage"
  (cd dist && find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum) > dist.sha256
  find dist -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum > release.sha256
  printf '%s\n' "${GITHUB_SHA:-$(git -C "$repo_dir" rev-parse HEAD)}" > COMMIT_SHA
  tar --format ustar --create --gzip --file "$output_dir/release.tar.gz" \
    COMMIT_SHA dist.sha256 release.sha256 dist
)
