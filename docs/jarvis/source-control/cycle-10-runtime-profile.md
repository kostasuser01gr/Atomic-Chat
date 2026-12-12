# Cycle 10: test-runner architecture diagnostics

The aggregate test summary now prints the reported machine architecture and
the running Python interpreter's width independently. This avoids inferring
Python width from an architecture label or from a universal executable. The
machine label is normalized for common aliases; unavailable or malformed
values are reported as unknown. The probe does not collect a hostname, user,
paths, serial numbers, or network details. The reported architecture is
not hardware attestation and can reflect a translated runtime.

References: [Python platform documentation](https://docs.python.org/3/library/platform.html#platform.machine)
and [sys.maxsize](https://docs.python.org/3/library/sys.html#sys.maxsize).

Focused checks: `python -m unittest discover -s scripts -p test_atomic_runtime_profile.py`.
The cycle receipt records whether these tests actually ran.
