#!/usr/bin/env python3
import argparse
import html
import re
from pathlib import Path


MARKER = "<!-- catecash-audit-analytics:gtm-nkvpl9h7-v1 -->"
GTM_URL = "https://www.googletagmanager.com/gtm.js?id=GTM-NKVPL9H7"
SNIPPET = f"""{MARKER}
<script async src="{GTM_URL}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){{dataLayer.push(arguments);}}
  gtag('js', new Date());
</script>
"""


def canonical_for(root: Path, page: Path) -> str:
    relative = page.relative_to(root)
    if relative == Path("index.html"):
        return "https://catecash.com/mainnet-audit/"
    if relative.name != "index.html":
        raise ValueError(f"audit page is not a route index: {relative}")
    return f"https://catecash.com/mainnet-audit/{relative.parent.as_posix()}/"


def stamp(root: Path, page: Path) -> None:
    text = page.read_text()
    canonical = canonical_for(root, page)
    canonical_tag = f'<link rel="canonical" href="{canonical}">'
    if 'name="description"' not in text:
        title = re.search(r"<title>(.*?)</title>", text, re.IGNORECASE | re.DOTALL)
        if not title:
            raise ValueError(f"missing title: {page}")
        description = html.escape(f"Cate Cash audit report: {title.group(1)}.", quote=True)
        text = text[:title.start()] + f'<meta name="description" content="{description}">' + text[title.start():]
    if 'name="keywords"' not in text:
        head_end = text.lower().find("</head>")
        if head_end < 0:
            raise ValueError(f"missing head element: {page}")
        text = text[:head_end] + '<meta name="keywords" content="Cate Cash, Catecash, CATE, cat, cash">' + text[head_end:]
    if "rel=\"canonical\"" in text and canonical_tag not in text:
        raise ValueError(f"unexpected canonical link: {page}")
    if canonical_tag not in text:
        head_end = text.lower().find("</head>")
        if head_end < 0:
            raise ValueError(f"missing head element: {page}")
        text = text[:head_end] + canonical_tag + "\n" + text[head_end:]

    marker_count = text.count(MARKER)
    tag_count = text.count(GTM_URL)
    if marker_count == 0:
        if tag_count:
            raise ValueError(f"refusing to double-tag {page}")
        body = text.lower().find("<body")
        if body < 0:
            raise ValueError(f"missing body element: {page}")
        text = text[:body] + SNIPPET + text[body:]
    if text.count(MARKER) != 1 or text.count(GTM_URL) != 1:
        raise ValueError(f"analytics instrumentation is not unique: {page}")
    if text.count(canonical_tag) != 1:
        raise ValueError(f"canonical link is not unique: {page}")
    page.write_text(text)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    args = parser.parse_args()
    pages = sorted(args.root.glob("**/*.html"))
    if not pages:
        raise SystemExit("audit snapshot contains no HTML pages")
    for page in pages:
        stamp(args.root, page)
    print(f"validated audit analytics and canonicals on {len(pages)} HTML pages")


if __name__ == "__main__":
    main()
