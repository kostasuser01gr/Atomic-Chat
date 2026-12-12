from __future__ import annotations

import io
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch

from atomic_runtime_profile import VerificationRuntime, verification_runtime
from run_test_all import AggregateStats, print_summary


class RuntimeProfileTests(unittest.TestCase):
    def test_machine_and_interpreter_width_are_independent(self) -> None:
        with patch("atomic_runtime_profile.platform.machine", return_value=" AMD64 "), \
             patch("atomic_runtime_profile.sys.maxsize", (1 << 31) - 1):
            self.assertEqual(verification_runtime(), VerificationRuntime("x86_64", 32))

    def test_arm_alias_and_64_bit_python(self) -> None:
        with patch("atomic_runtime_profile.platform.machine", return_value="arm64"), \
             patch("atomic_runtime_profile.sys.maxsize", (1 << 63) - 1):
            self.assertEqual(verification_runtime(), VerificationRuntime("aarch64", 64))

    def test_empty_or_unsafe_machine_value_is_not_printed(self) -> None:
        for value in ("", "host.example.org", "x86\nspoof", "a" * 33):
            with self.subTest(value=value), \
                 patch("atomic_runtime_profile.platform.machine", return_value=value):
                self.assertEqual(verification_runtime().machine, "unknown")

    def test_machine_lookup_failure_preserves_python_width(self) -> None:
        with patch("atomic_runtime_profile.platform.machine", side_effect=OSError), \
             patch("atomic_runtime_profile.sys.maxsize", (1 << 63) - 1):
            self.assertEqual(verification_runtime(), VerificationRuntime("unknown", 64))

    def test_aggregate_runner_prints_runtime_without_hostname(self) -> None:
        out = io.StringIO()
        with patch("run_test_all.verification_runtime", return_value=VerificationRuntime("x86_64", 32)), \
             redirect_stdout(out):
            print_summary([], AggregateStats.empty(), 0.0)
        self.assertIn("Runtime: machine x86_64; Python 32-bit", out.getvalue())


if __name__ == "__main__":
    unittest.main()
