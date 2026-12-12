"""Minimal runtime diagnostics for Atomic verification tooling."""

from __future__ import annotations

import platform
import re
import sys
from dataclasses import dataclass

_MACHINE = re.compile(r"[a-z0-9][a-z0-9_-]{0,31}", flags=re.ASCII)
_ALIASES = {"amd64": "x86_64", "x64": "x86_64", "arm64": "aarch64",
            "i386": "x86", "i486": "x86", "i586": "x86", "i686": "x86"}


@dataclass(frozen=True)
class VerificationRuntime:
    machine: str
    python_bits: int


def verification_runtime() -> VerificationRuntime:
    """Describe reported machine and interpreter width independently."""
    try:
        machine = platform.machine().strip().lower()
    except OSError:
        machine = ""
    if not _MACHINE.fullmatch(machine):
        machine = "unknown"
    else:
        machine = _ALIASES.get(machine, machine)
    return VerificationRuntime(machine, sys.maxsize.bit_length() + 1)
