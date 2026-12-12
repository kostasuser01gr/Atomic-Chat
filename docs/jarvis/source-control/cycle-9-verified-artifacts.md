# Cycle 9: verified cassette writes

The opt-in cloud fixture recorder still renders the same sanitized JSON. It
now stages the immutable encoded bytes beside the destination using bounded
64 KiB copies, flushes and syncs the staged file, independently reads its size
and SHA-256, then replaces the old file atomically. Failed copies or publishes
do not replace the previous cassette; directory and link destinations are
rejected. No provider, credential, or network behavior is added by this change.

This is protection against interrupted or corrupted artifact writes in a
caller-controlled directory, not a security boundary against a hostile local
writer, a multisession lock, or a power-loss durability guarantee after rename.

Source: [Python shutil.copyfileobj](https://docs.python.org/3/library/shutil.html#shutil.copyfileobj).

Focused runtime tests (no provider credentials or network needed):
`python -m unittest discover -s scripts -p test_atomic_verified_artifact.py`.
The GitHub cycle receipt records whether these ran.
