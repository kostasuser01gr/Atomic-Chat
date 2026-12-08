# Pinned macOS sidecar resource stage

An opt-in build preparation step, not a release or installation.

The verifier can now stage the eleven pinned release input files, without
executing them. The resource staging script rechecks the exact bytes it
consumes, selects individual regular archive members, verifies each Mach-O
architecture, and creates universal Core, Bun and uv candidates. Thin Bun and
uv slices use the names expected by the Tauri externalBin convention.

Run in a disposable macOS ARM64 build workspace with a new output directory.
Outputs have no execute bits and are not automatically copied into a user's
application resources. The legacy downloaders are not replaced yet.

The selected stage intentionally does not install SQLite-vec, Pi, cloudflared,
the Swift Foundation Models server, generated extensions or llama.cpp resources.
SQLite-vec archive hashes are checked by the verifier, but library selection and
packaging need separate validation. Existing Pi/cloudflared pins need byte and
packaging verification; no tunnel or sidecar is started here. The Swift project
has Package.resolved, but locked compilation and package assembly remain open.

Before packaging: validate output digests and executable permissions in a fresh
build tree, complete the remaining resources and license notices, test startup
and WebView isolation, and prove functional parity. Active broad asset scope
remains blocked. This is not a full app package or a release authorization.
