import importlib.util
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).parent / "scripts" / "stamp-audit-site.py"
SPEC = importlib.util.spec_from_file_location("stamp_audit_site", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class StampAuditSiteTests(unittest.TestCase):
    def test_stamp_is_idempotent_and_route_specific(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            latest = root / "index.html"
            report = root / "29000-0123456789abcdef" / "index.html"
            report.parent.mkdir()
            source = "<!doctype html><html><head><title>Audit</title></head><body>passed</body></html>"
            latest.write_text(source)
            report.write_text(source)

            for page in (latest, report):
                MODULE.stamp(root, page)
                MODULE.stamp(root, page)

            self.assertIn('href="https://catecash.com/mainnet-audit/"', latest.read_text())
            self.assertIn(
                'href="https://catecash.com/mainnet-audit/29000-0123456789abcdef/"',
                report.read_text(),
            )
            for page in (latest, report):
                text = page.read_text()
                self.assertEqual(text.count(MODULE.MARKER), 1)
                self.assertEqual(text.count(MODULE.GTM_URL), 1)
                self.assertEqual(text.count('name="description" content="Cate Cash'), 1)
                self.assertEqual(text.count('name="keywords" content="Cate Cash, Catecash, CATE, cat, cash"'), 1)

    def test_existing_unmanaged_tag_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            page = root / "index.html"
            page.write_text(
                f"<!doctype html><html><head><title>Audit</title></head><body><script src=\"{MODULE.GTM_URL}\"></script></body></html>"
            )
            with self.assertRaisesRegex(ValueError, "double-tag"):
                MODULE.stamp(root, page)


if __name__ == "__main__":
    unittest.main()
