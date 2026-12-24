#!/usr/bin/env python3
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse
import re
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
ORIGIN = "https://catecash.com"
SITEMAP = DIST / "sitemap.xml"

tree = ET.parse(SITEMAP)
namespace = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
urls = [node.text for node in tree.findall("s:url/s:loc", namespace)]
if len(urls) != len(set(urls)):
    raise SystemExit("sitemap.xml contains a duplicate URL")
for url in urls:
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.netloc != "catecash.com":
        raise SystemExit(f"sitemap URL is outside the canonical origin: {url}")

canonical_pattern = re.compile(
    r'<link\s+rel="canonical"\s+href="([^"]+)"', re.IGNORECASE
)


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.values = {}

    def handle_starttag(self, tag, attrs):
        if tag == "meta":
            attributes = dict(attrs)
            self.values[attributes.get("name") or attributes.get("property")] = attributes.get("content", "")


html_pages = sorted(DIST.glob("**/index.html"))
for index in html_pages:
    route = "/" if index == DIST / "index.html" else f"/{index.parent.relative_to(DIST).as_posix()}/"
    expected = f"{ORIGIN}{route}"
    content = index.read_text()
    match = canonical_pattern.search(content)
    if not match:
        raise SystemExit(f"missing canonical link: {index.relative_to(ROOT)}")
    if match.group(1) != expected:
        raise SystemExit(f"unexpected canonical link in {index.relative_to(ROOT)}")
    if expected not in urls:
        raise SystemExit(f"canonical HTML route is missing from sitemap.xml: {expected}")
    metadata = Metadata()
    metadata.feed(content)
    if metadata.values.get("keywords") != "Cate Cash, Catecash, CATE, cat, cash":
        raise SystemExit(f"unexpected keywords: {index.relative_to(ROOT)}")
    if "Cate Cash" not in metadata.values.get("description", ""):
        raise SystemExit(f"description must include Cate Cash: {index.relative_to(ROOT)}")

for route in ("/faucet/devnet/", "/faucet/testnet/", "/mainnet-archive/"):
    if f"{ORIGIN}{route}" not in urls:
        raise SystemExit(f"public same-origin faucet route is missing: {route}")

robots = (DIST / "robots.txt").read_text()
if "Disallow: /api/" not in robots:
    raise SystemExit("robots.txt must keep API routes out of crawl scope")
if f"Sitemap: {ORIGIN}/sitemap.xml" not in robots:
    raise SystemExit("robots.txt does not advertise the canonical sitemap")

release = __import__("json").loads((DIST / "mainnet-archive-release.json").read_text())
if not re.fullmatch(r"[0-9a-f]{40}", release.get("commit", "")):
    raise SystemExit("mainnet archive release has an invalid source commit")
if release.get("published_path") != "/mainnet-archive/":
    raise SystemExit("mainnet archive release has an invalid public path")

audit_release_path = DIST / "mainnet-audit-release.json"
if audit_release_path.exists():
    audit_release = __import__("json").loads(audit_release_path.read_text())
    if not re.fullmatch(r"[0-9a-f]{40}", audit_release.get("audit_commit", "")):
        raise SystemExit("mainnet audit release has an invalid source commit")
    report_id = audit_release.get("report_id", "")
    if not re.fullmatch(r"[0-9]+-[0-9a-f]{16}(?:-failed|-expanded)?", report_id):
        raise SystemExit("mainnet audit release has an invalid report ID")
    status = audit_release.get("status")
    valid_ids = {
        "passed": not report_id.endswith(("-failed", "-expanded")),
        "failed": report_id.endswith("-failed"),
        "completed_with_current_source_failure": report_id.endswith("-expanded"),
    }
    if status not in valid_ids or not valid_ids[status]:
        raise SystemExit("mainnet audit release status does not match its report ID")
    if audit_release.get("published_path") != "/mainnet-audit/":
        raise SystemExit("mainnet audit release has an invalid public path")
    for route in ("/mainnet-audit/", f"/mainnet-audit/{report_id}/"):
        if f"{ORIGIN}{route}" not in urls:
            raise SystemExit(f"mainnet audit route is missing from sitemap: {route}")

print(f"validated {len(urls)} sitemap URLs and {len(html_pages)} canonical HTML routes")
