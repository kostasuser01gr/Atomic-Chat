"""Run with: python -m unittest discover -s scripts -p 'test_atomic_output_capacity.py'."""

from __future__ import annotations

import importlib.util
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from atomic_output_capacity import inspect_output_capacity


class OutputCapacityTest(unittest.TestCase):
    def test_exact_threshold_and_one_byte_short(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp)
            usage = shutil.disk_usage(path)
            fake = type(usage)(120, 20, 100)
            with patch("atomic_output_capacity.shutil.disk_usage", return_value=fake):
                self.assertTrue(inspect_output_capacity(path, 100).sufficient)
                self.assertFalse(inspect_output_capacity(path, 101).sufficient)

    def test_missing_output_uses_existing_parent_without_creating_directory(self):
        with tempfile.TemporaryDirectory() as temp:
            parent = Path(temp).resolve()
            target = parent / "missing" / "output"
            usage = shutil.disk_usage(parent)
            with patch("atomic_output_capacity.shutil.disk_usage", return_value=usage) as probe:
                inspect_output_capacity(target, 0)
                probe.assert_called_once_with(parent)
            self.assertFalse(target.parent.exists())

    def test_existing_file_and_invalid_minimum_are_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / "not-a-directory"
            path.touch()
            with self.assertRaises(NotADirectoryError):
                inspect_output_capacity(path, 1)
            with self.assertRaises(ValueError):
                inspect_output_capacity(path.parent, -1)

    def test_live_cli_stops_before_sidecars_when_space_is_insufficient(self):
        path = Path(__file__).with_name("test-local-sidecars.py")
        spec = importlib.util.spec_from_file_location("atomic_live_sidecar_cli_test", path)
        mod = importlib.util.module_from_spec(spec)
        with patch.dict(sys.modules, {spec.name: mod}):
            spec.loader.exec_module(mod)
            usage = shutil.disk_usage(path.parent)
            fake = type(usage)(120, 119, 1)
            with (
                patch.object(sys, "argv", [str(path), "--output-dir", str(path.parent), "--min-free-bytes", "2"]),
                patch("atomic_output_capacity.shutil.disk_usage", return_value=fake),
                patch.object(mod, "prerequisites") as prereq,
            ):
                self.assertEqual(mod.main(), 3)
                prereq.assert_not_called()


if __name__ == "__main__":
    unittest.main()
