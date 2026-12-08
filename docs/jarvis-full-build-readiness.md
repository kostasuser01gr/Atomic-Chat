# Foundation full-build readiness — evidence and open inputs

This is a source audit, not a release approval. The existing active
configuration remains blocked by the original foundation preflight.

The macOS native test harness has passed with inert resources. A real build
has additional inputs that are not yet immutable:
- scripts/download-bin.mjs: Bun and uv use releases/latest; the sqlite-vec
  resolver also uses releases/latest (platform-specific).
- web-app/scripts/fetch-seed-catalog.mjs: default snapshot comes from main;
  fallback can preserve stale assets or use a baseline.
- scripts/download-core.mjs: version is pinned, but release checksums are
  downloaded from the same release; the source tag is not verified signed.
- Full build also requires generated extensions, sidecars and resource
  packaging. Stub resources cannot establish full-build acceptance.

Atomic Core v0.24.16, source commit 5bcb5093293e4855f6adbb44f1a8aae84eede1b6.
Expected release metadata digests (SHA-256, not independently downloaded bytes):
- atomic-chat-core-0.24.16-aarch64-apple-darwin:
  4b5f0e0747c9e68e2ed6058fbc38aa186fa60e11d9e3f5be18a83b0b6b7c2634
- atomic-chat-app-core-0.24.16-aarch64-apple-darwin:
  de498186516ca6df6ce271d31a4754d73596add1be82ce8d53803fd66ea4c8fc
- SHA256SUMS:
  26f2615a09c4e98ba618e45e5baecc20758f3e0b40dc9db141ec0c1439c72992

Source: https://github.com/AtomicBot-ai/atomic-chat-core/releases/tag/v0.24.16
No binaries were fetched or executed for this audit.

Lockfile metadata at the parent source (counts of resolution/checksum lines):
- yarn.lock: 2007 / 1859
- extensions/yarn.lock: 487 / 395
- src-tauri/plugins/yarn.lock: 133 / 105
Different counts are not evidence of corruption: workspaces, optional
platform packages, links and local archives require separate interpretation.
No license or vulnerability clearance is implied.

Acceptance requires immutable asset selection, independent verification of
downloaded bytes before execution, license reconciliation, locked frontend
and native builds, isolated runtime checks and reproducibility evidence.
No paid runner, external AI API or publishing is authorized by this report.
