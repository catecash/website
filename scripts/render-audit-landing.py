#!/usr/bin/env python3
"""Refresh the report list in the website-owned audit landing page."""

import argparse
import json
import re
from pathlib import Path


START = "      <!-- BEGIN audit-report-list -->"
END = "      <!-- END audit-report-list -->"
REPORT_ID = re.compile(r"([0-9]+)-[0-9a-f]{16}(-failed|-expanded)?")
LABELS = {
    None: "Passed",
    "-failed": "Current-source replay failed",
    "-expanded": "Historical replay passed, current-source failure recorded",
}


def render(root, latest):
    landing = (root / "index.html").read_text()
    if landing.count(START) != 1 or landing.count(END) != 1:
        raise ValueError("website audit landing is missing its report-list markers")
    before, _, remainder = landing.partition(START)
    _, end, after = remainder.partition(END)
    if not end:
        raise ValueError("website audit landing report-list markers are out of order")

    reports = []
    for page in root.glob("*/index.html"):
        report_id = page.parent.name
        match = REPORT_ID.fullmatch(report_id)
        if not match:
            raise ValueError(f"invalid audit report directory: {report_id}")
        reports.append((int(match[1]), report_id, LABELS[match[2]]))
    if not any(report_id == latest for _, report_id, _ in reports):
        raise ValueError("latest audit report is missing from the website")

    items = []
    reports.sort(reverse=True)
    reports.sort(key=lambda report: report[1] != latest)
    for height, report_id, label in reports:
        prefix = "Latest · " if report_id == latest else ""
        items.append(f'        <li><a href="{report_id}/">{prefix}Height {height:,} · {label}</a></li>')
    block = "\n".join([START, '      <ul class="audit-trace">', *items, "      </ul>", END])
    return before + block + after


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("release", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    latest = json.loads(args.release.read_text())["report_id"]
    content = render(args.root, latest)
    landing = args.root / "index.html"
    if args.check:
        if landing.read_text() != content:
            parser.exit(1, "Audit landing report list is stale. Run scripts/render-audit-landing.py.\n")
    else:
        landing.write_text(content)


if __name__ == "__main__":
    main()
