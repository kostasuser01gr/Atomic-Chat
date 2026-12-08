#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Prepare pinned macOS resource candidates without launching any sidecar."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
LIMIT = 128 * 1024 * 1024
TRIPLES = {"arm64": "aarch64-apple-darwin", "x86_64": "x86_64-apple-darwin"}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def read_verified(path, meta):
    if path.is_symlink() or not path.is_file():
        raise ValueError("Not a regular input: " + path.name)
    if type(meta["size"]) is not int or not 0 < meta["size"] <= LIMIT:
        raise ValueError("Invalid input size")
    if path.stat().st_size != meta["size"]:
        raise ValueError("Input size mismatch: " + path.name)
    data = path.read_bytes()
    if len(data) != meta["size"] or sha256(data) != meta["sha256"]:
        raise ValueError("Input digest mismatch: " + path.name)
    return data


def write_exclusive(path, data):
    if not 0 < len(data) <= LIMIT:
        raise ValueError("Invalid extracted member size")
    with path.open("xb") as out:
        out.write(data)
    path.chmod(0o600)


def extract_member(archive, member, output):
    # Never extract an entire archive or trust paths from the archive.
    # Require exactly one regular member with the specified literal name.
    if archive.name.endswith(".zip"):
        with zipfile.ZipFile(archive) as z:
            matches = [i for i in z.infolist() if i.filename == member]
            if len(matches) != 1:
                raise ValueError("Missing or duplicate ZIP member")
            i = matches[0]
            mode = (i.external_attr >> 16) & 0xFFFF
            if i.is_dir() or stat.S_IFMT(mode) not in (0, stat.S_IFREG):
                raise ValueError("Non-regular ZIP member")
            if not 0 < i.file_size <= LIMIT:
                raise ValueError("ZIP member size outside limit")
            with z.open(i) as src:
                data = src.read(LIMIT + 1)
    else:
        with tarfile.open(archive, "r:gz") as t:
            matches = [i for i in t.getmembers() if i.name in (member, "./" + member)]
            if len(matches) != 1 or not matches[0].isfile():
                raise ValueError("Missing, duplicate or non-regular TAR member")
            i = matches[0]
            if not 0 < i.size <= LIMIT:
                raise ValueError("TAR member size outside limit")
            with t.extractfile(i) as src:
                data = src.read(LIMIT + 1)
    if len(data) != (i.file_size if archive.name.endswith(".zip") else i.size):
        raise ValueError("Truncated member")
    write_exclusive(output, data)


def archs(path):
    result = subprocess.run(
        ["/usr/bin/lipo", "-archs", str(path)], check=True,
        capture_output=True, text=True, timeout=30
    )
    return set(result.stdout.split())


def require_arch(path, expected):
    if archs(path) != set(expected):
        raise ValueError("Unexpected Mach-O architecture: " + path.name)


def merge(slices, output):
    if output.exists():
        raise ValueError("Output already exists")
    subprocess.run(
        ["/usr/bin/lipo", "-create", *map(str, slices), "-output", str(output)],
        check=True, timeout=60
    )
    require_arch(output, TRIPLES)
    output.chmod(0o600)


def prepare(inputs, destination):
    if sys.platform != "darwin" or os.uname().machine != "arm64":
        raise ValueError("Only macOS ARM64 staging is admitted")
    if destination.exists() or destination.is_symlink():
        raise ValueError("Destination must be new")
    manifest = json.loads((ROOT / "docs/jarvis-build-inputs.json").read_text())
    if manifest["schemaVersion"] != 1:
        raise ValueError("Unsupported manifest")
    entries = manifest["assets"]
    by_name = {x["name"]: x for x in entries}
    if len(entries) != 11 or len(by_name) != 11:
        raise ValueError("Unexpected manifest shape")
    pkg = json.loads((ROOT / "package.json").read_text())
    version = pkg["atomicCore"]["version"]
    if version != "0.24.16":
        raise ValueError("Core pin drift")
    with tempfile.TemporaryDirectory(prefix="jarvis-stage-", dir=destination.parent) as tmp:
        work = Path(tmp)
        stage = work / "bin"
        stage.mkdir(mode=0o700)
        # Recheck at point of use; extraction consumes a private checked copy.
        def checked(name):
            meta = by_name[name]
            path = work / name
            write_exclusive(path, read_verified(inputs / name, meta))
            return path

        for binary in ("atomic-chat-core", "atomic-chat-app-core"):
            slices = []
            for arch, triple in TRIPLES.items():
                source = checked(f"{binary}-{version}-{triple}")
                require_arch(source, [arch])
                slices.append(source)
            merge(slices, stage / binary)

        for binary in ("bun", "uv"):
            slices = []
            for arch, triple in TRIPLES.items():
                if binary == "bun":
                    suffix = "darwin-aarch64" if arch == "arm64" else "darwin-x64"
                    name = f"bun-{suffix}.zip"
                    member = f"bun-{suffix}/bun"
                else:
                    name = f"uv-{triple}.tar.gz"
                    member = f"uv-{triple}/uv"
                archive = checked(name)
                target = stage / f"{binary}-{triple}"
                extract_member(archive, member, target)
                require_arch(target, [arch])
                slices.append(target)
            merge(slices, stage / f"{binary}-universal-apple-darwin")
        # No executable bit, launch, signing, or remote access.
        outputs = sorted(stage.iterdir())
        if len(outputs) != 8:
            raise ValueError("Unexpected output inventory")
        evidence = [
            {"name": p.name, "size": p.stat().st_size,
             "sha256": sha256(p.read_bytes()), "architectures": sorted(archs(p))}
            for p in outputs
        ]
        (stage / "jarvis-stage-evidence.json").write_text(json.dumps(evidence, indent=2) + "\n")
        # New destination on same filesystem; existing installations untouched.
        stage.rename(destination)
        print("SIDECAR_STAGE_PASS", len(evidence))
        print(json.dumps(evidence, indent=2))


class Tests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)

    def tearDown(self):
        self.temp.cleanup()

    def test_digest(self):
        p = self.root / "fixture"
        p.write_bytes(b"fixture")
        self.assertEqual(read_verified(p, {"size": 7, "sha256": sha256(b"fixture")}), b"fixture")

    def test_tamper(self):
        p = self.root / "fixture"
        p.write_bytes(b"fixture")
        with self.assertRaises(ValueError):
            read_verified(p, {"size": 7, "sha256": "0"*64})

    def test_symlink_input(self):
        p = self.root / "file"
        p.write_bytes(b"fixture")
        link = self.root / "link"
        link.symlink_to(p)
        with self.assertRaises(ValueError):
            read_verified(link, {"size": 7, "sha256": sha256(b"fixture")})

    def test_zip_selects_only_exact_member(self):
        p = self.root / "archive.zip"
        with zipfile.ZipFile(p, "w") as z:
            z.writestr("dir/bin", b"fixture")
            z.writestr("../outside", b"ignored")
        out = self.root / "selected"
        extract_member(p, "dir/bin", out)
        self.assertEqual(out.read_bytes(), b"fixture")
        self.assertFalse((self.root.parent / "outside").exists())
        self.assertEqual(stat.S_IMODE(out.stat().st_mode), 0o600)

    def test_zip_symlink(self):
        p = self.root / "archive.zip"
        with zipfile.ZipFile(p, "w") as z:
            i = zipfile.ZipInfo("dir/bin")
            i.create_system = 3
            i.external_attr = (stat.S_IFLNK | 0o777) << 16
            z.writestr(i, "elsewhere")
        with self.assertRaises(ValueError):
            extract_member(p, "dir/bin", self.root / "out")

    def test_tar_regular(self):
        import io
        p = self.root / "archive.tar.gz"
        with tarfile.open(p, "w:gz") as t:
            i = tarfile.TarInfo("./dir/bin")
            i.size = 7
            t.addfile(i, io.BytesIO(b"fixture"))
        out = self.root / "out"
        extract_member(p, "dir/bin", out)
        self.assertEqual(out.read_bytes(), b"fixture")

    def test_tar_link(self):
        p = self.root / "archive.tar.gz"
        with tarfile.open(p, "w:gz") as t:
            i = tarfile.TarInfo("dir/bin")
            i.type = tarfile.SYMTYPE
            i.linkname = "elsewhere"
            t.addfile(i)
        with self.assertRaises(ValueError):
            extract_member(p, "dir/bin", self.root / "out")

    def test_existing_output(self):
        p = self.root / "out"
        p.write_bytes(b"preserve")
        with self.assertRaises(FileExistsError):
            write_exclusive(p, b"new")
        self.assertEqual(p.read_bytes(), b"preserve")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--inputs", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.self_test and args.inputs is None and args.output is None:
        unittest.main(argv=[sys.argv[0]])
    elif not args.self_test and args.inputs and args.output:
        prepare(args.inputs.absolute(), args.output.absolute())
    else:
        parser.error("Choose --self-test or --inputs and --output")
