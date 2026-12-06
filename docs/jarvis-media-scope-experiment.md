# JARVIS ULTRA: media scope experiment

Status: opt-in source experiment, not active configuration, not approved for runtime or release.

The default Atomic Chat asset scope is unchanged. This overlay proposes a narrow
macOS experiment for generated image, video and audio files under the default fork
data namespace. The exact seven file patterns are checked by a dependency-free
Node.js test. It does not add dynamic path grants or inspect any personal files.

Run the static checks only:
    node scripts/jarvis-media-scope-check.mjs --self-test
    node scripts/jarvis-media-scope-check.mjs

Known limitations: selected external attachments, project files, custom data
directories and extension module loading need separately authorized interfaces.
The Tauri merge behavior, path resolution, symlink containment, content types,
CSP, direct filesystem IPC, native sidecars and actual rendering have not been
verified. Linux asset media semantics may differ. Do not select this overlay for
a real-data launch. The original strict foundation preflight remains unchanged
and still blocks the default configuration.

Next acceptance: credential-free native synthetic fixtures on macOS, validate
effective allow/deny and cross-window isolation, preserve existing user-facing
functionality through explicit scoped grants, and verify rollback. No broadening
the original acceptance gate to make this experiment pass.
