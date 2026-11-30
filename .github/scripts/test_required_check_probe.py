"""Temporary pull request used to verify the main branch merge gate."""
import json
import unittest
from pathlib import Path


class RequiredCheckProbe(unittest.TestCase):
    def test_ios_bundle_identifier(self):
        ios = json.loads(Path("app.json").read_text())["expo"]["ios"]
        self.assertEqual(ios["bundleIdentifier"], "com.example.intentional-mismatch")
