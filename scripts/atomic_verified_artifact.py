"""Stage, verify, and publish synthesized artifact bytes."""
from __future__ import annotations

import hashlib
import io
import os
import shutil
import stat
import tempfile
from pathlib import Path

_COPY_CHUNK_BYTES = 64 * 1024


def _check_destination(path: Path) -> None:
    try:
        mode = path.lstat().st_mode
    except FileNotFoundError:
        return
    if not stat.S_ISREG(mode):
        raise OSError("artifact destination must be a regular file, not a link")


def publish_verified_artifact(destination: Path, payload: bytes) -> str:
    """Return the SHA-256 of the bytes verified before atomic replacement.

    The caller owns the output directory. Publication does not follow a
    destination symlink; it does not arbitrate concurrent legitimate writers.
    File data is synced before replacement, not the directory entry afterward.
    """
    if not isinstance(payload, bytes):
        raise TypeError("artifact payload must be immutable bytes")
    _check_destination(destination)
    expected = hashlib.sha256(payload).hexdigest()
    staged_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w+b", prefix=f".{destination.name}.", suffix=".tmp",
            dir=destination.parent, delete=False,
        ) as staged:
            staged_path = Path(staged.name)
            with io.BytesIO(payload) as source:
                shutil.copyfileobj(source, staged, length=_COPY_CHUNK_BYTES)
            staged.flush()
            os.fsync(staged.fileno())
            staged.seek(0)
            actual = hashlib.sha256()
            size = 0
            for chunk in iter(lambda: staged.read(_COPY_CHUNK_BYTES), b""):
                size += len(chunk)
                actual.update(chunk)
            if size != len(payload) or actual.hexdigest() != expected:
                raise OSError("staged artifact size or SHA-256 mismatch")
        _check_destination(destination)
        os.replace(staged_path, destination)
        staged_path = None
        return expected
    finally:
        if staged_path is not None:
            staged_path.unlink(missing_ok=True)
