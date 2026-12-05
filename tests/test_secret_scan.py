import importlib.util
import os
import unittest

_SPEC = importlib.util.spec_from_file_location("secret_scan", os.path.join(os.path.dirname(__file__), "..", "tools", "secret_scan.py"))
secret_scan = importlib.util.module_from_spec(_SPEC)
_SPEC.loader.exec_module(secret_scan)


class SecretScanTest(unittest.TestCase):
    def test_detects_telegram_token(self):
        fake = "12345678" + ":AA" + "x" * 33
        self.assertTrue(secret_scan.scan_text('"bot_token": "%s"' % fake))

    def test_detects_named_secret(self):
        self.assertTrue(secret_scan.scan_text('password = "abcdefghijklmnopqrstuvwxyz"'))

    def test_ignores_placeholders(self):
        self.assertEqual(secret_scan.scan_text('"bot_token": "YOUR_TOKEN"'), [])
        self.assertEqual(secret_scan.scan_text("token = getToken()"), [])


if __name__ == "__main__":
    unittest.main()
