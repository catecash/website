#!/usr/bin/env python3
import argparse
from pathlib import Path


MARKER = "<!-- catecash-archive-analytics:gtm-nkvpl9h7-v1 -->"
GTM_URL = "https://www.googletagmanager.com/gtm.js?id=GTM-NKVPL9H7"
SNIPPET = f"""{MARKER}
<script async src="{GTM_URL}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){{dataLayer.push(arguments);}}
  gtag('js', new Date());
</script>
"""


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("root", type=Path)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()

    pages = sorted(args.root.glob("**/*.html"))
    if not pages:
        raise SystemExit("archive contains no HTML pages")
    for page in pages:
        text = page.read_text()
        marker_count = text.count(MARKER)
        tag_count = text.count(GTM_URL)
        if marker_count == 0:
            if tag_count:
                raise SystemExit(f"refusing to double-tag {page}")
            body = text.lower().find("<body")
            if body < 0:
                raise SystemExit(f"missing body element: {page}")
            text = text[:body] + SNIPPET + text[body:]
            if args.write:
                page.write_text(text)
        if text.count(MARKER) != 1 or text.count(GTM_URL) != 1:
            raise SystemExit(f"analytics instrumentation is not unique: {page}")
        if text.count("function gtag(){dataLayer.push(arguments);}") != 1:
            raise SystemExit(f"analytics bootstrap is not unique: {page}")
    print(f"validated analytics instrumentation on {len(pages)} HTML pages")


if __name__ == "__main__":
    main()
