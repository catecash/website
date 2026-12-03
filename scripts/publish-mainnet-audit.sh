#!/usr/bin/env bash
set -euo pipefail

usage() { echo "usage: $0 AUDIT_MAIN_COMMIT" >&2; exit 2; }
[[ $# -eq 1 && "$1" =~ ^[0-9a-f]{40}$ ]] || usage
audit_commit="$1"
repo="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
audit_url="${CATECASH_AUDIT_REPOSITORY:-https://github.com/catecash/catecash-integrity-auditor.git}"

[[ -z "$(git -C "$repo" status --porcelain --untracked-files=no)" ]] || {
  echo "website worktree is not clean" >&2
  exit 1
}
published_main="$(git ls-remote "$audit_url" refs/heads/main | awk '{print $1}')"
[[ "$published_main" == "$audit_commit" ]] || {
  echo "requested audit commit is not the published main commit" >&2
  exit 1
}

tmp="$(mktemp -d)"
trap 'chmod -R u+w "$tmp" 2>/dev/null || true; rm -r "$tmp"' EXIT
git -C "$tmp" init -q
git -C "$tmp" remote add origin "$audit_url"
git -C "$tmp" fetch -q --depth=1 origin "$audit_commit"
git -C "$tmp" checkout -q --detach FETCH_HEAD

audit_metadata="$(python3 - "$tmp/reports/latest.json" <<'PY'
import json, re, sys
from pathlib import Path

metadata = json.loads(Path(sys.argv[1]).read_text())
report_id = metadata.get("report_id", "")
height = metadata.get("height")
block_hash = metadata.get("block_hash", "")
path = metadata.get("path", "")
status = metadata.get("status", "")
if not re.fullmatch(r"[0-9]+-[0-9a-f]{16}(?:-failed|-expanded)?", report_id):
    raise SystemExit("invalid audit report ID")
if not isinstance(height, int) or height < 0 or not re.fullmatch(r"[0-9a-f]{64}", block_hash):
    raise SystemExit("invalid audit snapshot metadata")
valid_ids = {
    "passed": not report_id.endswith(("-failed", "-expanded")),
    "failed": report_id.endswith("-failed"),
    "completed_with_current_source_failure": report_id.endswith("-expanded"),
}
if status not in valid_ids or not valid_ids[status]:
    raise SystemExit("audit status does not match its immutable report ID")
if path != f"reports/{report_id}/index.html":
    raise SystemExit("audit report path does not match its immutable ID")
print(report_id, height, block_hash, status, path)
PY
)"
read -r report_id height block_hash audit_status report_path <<<"$audit_metadata"
[[ -f "$tmp/$report_path" ]] || {
  echo "published audit snapshot is incomplete" >&2
  exit 1
}

source_report_sha256="$(shasum -a 256 "$tmp/$report_path" | awk '{print $1}')"
mkdir -p "$repo/dist/mainnet-audit/$report_id"
cp "$tmp/$report_path" "$repo/dist/mainnet-audit/$report_id/index.html"
python3 "$repo/scripts/stamp-audit-site.py" "$repo/dist/mainnet-audit"

python3 - "$repo/dist/mainnet-audit-release.json" "$audit_commit" "$report_id" \
  "$height" "$block_hash" "$audit_status" "$source_report_sha256" <<'PY'
import json, sys
from pathlib import Path

release = {
    "audit_commit": sys.argv[2],
    "report_id": sys.argv[3],
    "height": int(sys.argv[4]),
    "block_hash": sys.argv[5],
    "status": sys.argv[6],
    "source_report_sha256": sys.argv[7],
    "published_path": "/mainnet-audit/",
    "analytics_transform": "gtm-nkvpl9h7-v1",
}
Path(sys.argv[1]).write_text(json.dumps(release, indent=2) + "\n")
PY

python3 "$repo/scripts/render-audit-landing.py" "$repo/dist/mainnet-audit" \
  "$repo/dist/mainnet-audit-release.json"

python3 - "$repo/dist/sitemap.xml" "$repo/dist/mainnet-audit" <<'PY'
import sys
from pathlib import Path

path = Path(sys.argv[1])
audit_root = Path(sys.argv[2])
text = path.read_text()
start = "  <!-- BEGIN mainnet-audit-release -->"
end = "  <!-- END mainnet-audit-release -->"
report_ids = sorted(
    page.parent.name for page in audit_root.glob("*/index.html")
)
block = "\n".join([
    start,
    "  <url><loc>https://catecash.com/mainnet-audit/</loc></url>",
    *[
        f"  <url><loc>https://catecash.com/mainnet-audit/{report_id}/</loc></url>"
        for report_id in report_ids
    ],
    end,
])
if start in text:
    before, rest = text.split(start, 1)
    _, after = rest.split(end, 1)
    text = before + block + after
else:
    text = text.replace("</urlset>", block + "\n</urlset>")
path.write_text(text)
PY

python3 "$repo/scripts/check-discovery.py"
git -C "$repo" add dist/mainnet-audit dist/mainnet-audit-release.json dist/sitemap.xml
git -C "$repo" diff --cached --check
audit_status_upper="$(printf '%s' "$audit_status" | tr '[:lower:]' '[:upper:]')"
git -C "$repo" commit -m "Publish $audit_status_upper mainnet audit at height $height"
git -C "$repo" push origin HEAD:main
printf 'published audit %s from %s at website commit %s\n' \
  "$report_id" "$audit_commit" "$(git -C "$repo" rev-parse HEAD)"
