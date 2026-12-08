#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Assemble actual ARM64 package resources, only in a disposable CI checkout."""
import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("stage", ROOT / "scripts/stage-jarvis-macos-sidecars.py")
stage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stage)
EXPECTED = {
    "atomic-chat-core": {"arm64", "x86_64"},
    "atomic-chat-app-core": {"arm64", "x86_64"},
    "bun-aarch64-apple-darwin": {"arm64"},
    "bun-x86_64-apple-darwin": {"x86_64"},
    "bun-universal-apple-darwin": {"arm64", "x86_64"},
    "uv-aarch64-apple-darwin": {"arm64"},
    "uv-x86_64-apple-darwin": {"x86_64"},
    "uv-universal-apple-darwin": {"arm64", "x86_64"},
}


def digest(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError("Non-regular input: " + path.name)
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def copy_new(source, dest, mode):
    with source.open("rb") as src, dest.open("xb") as out:
        shutil.copyfileobj(src, out, length=1024 * 1024)
    if digest(source) != digest(dest):
        raise ValueError("Copy integrity mismatch")
    dest.chmod(mode)


def checked_download(meta, dest):
    url = "https://github.com/" + meta["repo"] + "/releases/download/" + meta["tag"] + "/" + meta["name"]
    subprocess.run(
        ["/usr/bin/curl", "--disable", "--fail", "--silent", "--show-error",
         "--location", "--proto", "=https", "--proto-redir", "=https",
         "--max-redirs", "5", "--connect-timeout", "20", "--max-time", "180",
         "--max-filesize", str(meta["size"]), "--output", str(dest), url],
        check=True, timeout=190,
    )
    stage.read_verified(dest, meta)


def require_ci():
    if (os.environ.get("GITHUB_ACTIONS") != "true" or
        os.environ.get("GITHUB_REPOSITORY") != "kostasuser01gr/Atomic-Chat" or
        os.environ.get("GITHUB_REF") != "refs/heads/jarvis/v1000-foundation" or
        sys.platform != "darwin" or os.uname().machine != "arm64"):
        raise ValueError("Only the designated disposable ARM64 CI checkout is admitted")


def assemble(inputs, staged):
    require_ci()
    resources = ROOT / "src-tauri/resources"
    dest = resources / "bin"
    if dest.exists() or dest.is_symlink():
        raise ValueError("Existing bin directory; refusing replacement")
    records = json.loads((staged / "jarvis-stage-evidence.json").read_text())
    if not isinstance(records, list) or len(records) != len(EXPECTED):
        raise ValueError("Unexpected stage inventory")
    by_name = {r["name"]: r for r in records}
    if set(by_name) != set(EXPECTED):
        raise ValueError("Stage inventory mismatch")
    for name, architectures in EXPECTED.items():
        p = staged / name
        r = by_name[name]
        if (p.stat().st_size != r["size"] or digest(p) != r["sha256"]
            or set(r["architectures"]) != architectures):
            raise ValueError("Stage evidence mismatch: " + name)
        stage.require_arch(p, architectures)

    manifest = json.loads((ROOT / "docs/jarvis-build-inputs.json").read_text())
    candidates = [m for m in manifest["assets"]
                  if m["name"] == "sqlite-vec-0.1.9-loadable-macos-aarch64.tar.gz"]
    if len(candidates) != 1:
        raise ValueError("SQLite-vec pin missing")
    sqlite = candidates[0]
    with tempfile.TemporaryDirectory(prefix="jarvis-package-", dir=resources) as tmp:
        work = Path(tmp)
        output = work / "bin"
        output.mkdir()
        for name in sorted(EXPECTED):
            copy_new(staged / name, output / name, 0o755)
        archive = work / sqlite["name"]
        stage.write_exclusive(archive, stage.read_verified(inputs / sqlite["name"], sqlite))
        with tarfile.open(archive, "r:gz") as t:
            libs = [m for m in t.getmembers() if m.isfile()
                    and Path(m.name).name in {"vec0.dylib", "sqlite-vec.dylib"}]
            if len(libs) != 1 or not 0 < libs[0].size <= stage.LIMIT:
                raise ValueError("Missing or ambiguous SQLite-vec dylib")
            with t.extractfile(libs[0]) as stream:
                data = stream.read(stage.LIMIT + 1)
            if len(data) != libs[0].size:
                raise ValueError("Truncated SQLite-vec member")
        target = output / "sqlite-vec.dylib"
        stage.write_exclusive(target, data)
        stage.require_arch(target, {"arm64"})
        target.chmod(0o644)

        # Only a pinned, upstream-approved backend. No mutable fallback.
        meta = json.loads((ROOT / "docs/jarvis-macos-backend-pin.json").read_text())
        archive = work / meta["name"]
        checked_download(meta, archive)
        extracted = work / "llama"
        extracted.mkdir()
        with tarfile.open(archive, "r:gz") as t:
            members = t.getmembers()
            if len(members) > 2000 or sum(m.size for m in members) > 512 * 1024 * 1024:
                raise ValueError("Backend archive exceeds extraction bounds")
            if any(not (m.isfile() or m.isdir() or m.issym() or m.islnk()) for m in members):
                raise ValueError("Unsupported archive member")
            t.extractall(extracted, members=members, filter="data")
        servers = [p for p in extracted.rglob("llama-server") if p.is_file() and not p.is_symlink()]
        if len(servers) != 1:
            raise ValueError("Backend layout ambiguous")
        stage.require_arch(servers[0], {"arm64"})
        backend = work / "backend"
        (backend / "build").mkdir(parents=True)
        shutil.copytree(servers[0].parent, backend / "build/bin", symlinks=True)
        for p in backend.rglob("*"):
            if p.is_symlink():
                resolved = p.resolve(strict=True)
                if not resolved.is_relative_to(backend.resolve()):
                    raise ValueError("Backend symlink escapes resource root")
        (backend / "version.txt").write_text(meta["tag"] + "\n")
        (backend / "backend.txt").write_text("macos-arm64\n")
        backend_dest = resources / "llamacpp-backend-upstream"
        if backend_dest.exists() or backend_dest.is_symlink():
            raise ValueError("Existing backend directory")
        output.rename(dest)
        backend.rename(backend_dest)
    print("PACKAGE_RESOURCE_STAGE_PASS", len(EXPECTED) + 1)
    print("PINNED_LLAMA_BACKEND_PASS", meta["tag"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inputs", type=Path, required=True)
    parser.add_argument("--staged", type=Path, required=True)
    args = parser.parse_args()
    assemble(args.inputs.absolute(), args.staged.absolute())
