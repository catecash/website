import importlib.util
import tempfile
import unittest
from pathlib import Path


REPO = Path(__file__).resolve().parent
SPEC = importlib.util.spec_from_file_location(
    "render_audit_landing", REPO / "scripts/render-audit-landing.py"
)
renderer = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(renderer)


class AuditLandingTest(unittest.TestCase):
    def test_later_report_preserves_landing_and_archived_reports(self):
        original = (REPO / "dist/mainnet-audit/index.html").read_text()
        failed = "29006-002019dc3d0b7734-failed"
        expanded = "29006-002019dc3d0b7734-expanded"
        later = "30000-0123456789abcdef"
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            landing = root / "index.html"
            landing.write_text(original)
            for report in (failed, expanded, later):
                (root / report).mkdir()
                (root / report / "index.html").write_text(report)

            updated = renderer.render(root, later)
            self.assertEqual(original.split(renderer.START)[0], updated.split(renderer.START)[0])
            self.assertEqual(original.split(renderer.END)[1], updated.split(renderer.END)[1])
            self.assertIn('class="audit-hero"', updated)
            self.assertIn('@media (max-width: 560px)', updated)
            self.assertIn('href="https://github.com/catecash/catecash-integrity-auditor/issues/1"', updated)
            self.assertIn('href="https://catecash.com/mainnet-audit/"', updated)
            self.assertEqual(updated.count("catecash-audit-analytics:gtm-nkvpl9h7-v1"), 1)
            self.assertIn(f'href="{later}/">Latest · Height 30,000', updated)
            for report in (failed, expanded, later):
                self.assertIn(f'href="{report}/"', updated)
                self.assertEqual((root / report / "index.html").read_text(), report)
            landing.write_text(updated)
            self.assertEqual(updated, renderer.render(root, later))
