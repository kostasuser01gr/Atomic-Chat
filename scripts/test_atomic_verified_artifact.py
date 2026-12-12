from __future__ import annotations

import hashlib
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from atomic_verified_artifact import publish_verified_artifact


class VerifiedArtifactTests(unittest.TestCase):
    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.path = self.root / "cassette.json"

    def test_replaces_existing_after_verifying_multiple_chunks(self) -> None:
        self.path.write_bytes(b"old")
        payload = b"abc" * 100_000
        self.assertEqual(publish_verified_artifact(self.path, payload),
                         hashlib.sha256(payload).hexdigest())
        self.assertEqual(self.path.read_bytes(), payload)
        self.assertEqual(list(self.root.iterdir()), [self.path])

    def test_allows_empty_payload(self) -> None:
        self.assertEqual(publish_verified_artifact(self.path, b""),
                         hashlib.sha256(b"").hexdigest())
        self.assertEqual(self.path.read_bytes(), b"")

    def test_same_size_corruption_preserves_old_artifact_and_cleans_stage(self) -> None:
        self.path.write_bytes(b"old")
        with patch("atomic_verified_artifact.shutil.copyfileobj",
                   side_effect=lambda src, out, length: out.write(b"BAD")):
            with self.assertRaisesRegex(OSError, "SHA-256 mismatch"):
                publish_verified_artifact(self.path, b"new")
        self.assertEqual(self.path.read_bytes(), b"old")
        self.assertEqual(list(self.root.iterdir()), [self.path])

    def test_replace_failure_cleans_stage_and_preserves_old_artifact(self) -> None:
        self.path.write_bytes(b"old")
        with patch("atomic_verified_artifact.os.replace", side_effect=PermissionError):
            with self.assertRaises(PermissionError):
                publish_verified_artifact(self.path, b"new")
        self.assertEqual(self.path.read_bytes(), b"old")
        self.assertEqual(list(self.root.iterdir()), [self.path])

    def test_rejects_directory_destination(self) -> None:
        self.path.mkdir()
        with self.assertRaisesRegex(OSError, "regular file"):
            publish_verified_artifact(self.path, b"new")
        self.assertTrue(self.path.is_dir())
        self.assertEqual(list(self.root.iterdir()), [self.path])

    def test_rejects_symlink_without_modifying_target(self) -> None:
        target = self.root / "target.json"
        target.write_bytes(b"keep")
        try:
            self.path.symlink_to(target)
        except (NotImplementedError, OSError):
            self.skipTest("symlink creation unavailable on this test host")
        with self.assertRaisesRegex(OSError, "not a link"):
            publish_verified_artifact(self.path, b"new")
        self.assertEqual(target.read_bytes(), b"keep")
        self.assertTrue(self.path.is_symlink())


if __name__ == "__main__":
    unittest.main()
