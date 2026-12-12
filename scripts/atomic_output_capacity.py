"""Read-only free-space preflight for Atomic's live test output directory."""

from __future__ import annotations

import shutil
import stat
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class OutputCapacity:
    free_bytes: int
    minimum_free_bytes: int

    @property
    def sufficient(self) -> bool:
        return self.free_bytes >= self.minimum_free_bytes


def inspect_output_capacity(output_dir: Path, minimum_free_bytes: int) -> OutputCapacity:
    """Inspect an existing directory or its nearest existing parent; do not write."""
    if type(minimum_free_bytes) is not int or minimum_free_bytes < 0:
        raise ValueError("Minimum free bytes must be a non-negative integer.")

    directory = output_dir.resolve(strict=False)
    while True:
        try:
            mode = directory.stat().st_mode
        except FileNotFoundError:
            parent = directory.parent
            if parent == directory:
                raise
            directory = parent
        else:
            if not stat.S_ISDIR(mode):
                raise NotADirectoryError("Output directory or its parent is not a directory.")
            break

    usage = shutil.disk_usage(directory)
    return OutputCapacity(free_bytes=usage.free, minimum_free_bytes=minimum_free_bytes)
