# P01.4 — Resource admission and frontend verification

Parent: 2396d4b7414ea9feaf63fd0a90c52b1624bf17c8. Development candidate only.

- The existing native hardware plugin exposes fresh system usage (MiB and CPU percent; source: src-tauri/plugins/tauri-plugin-hardware/src/commands.rs).
- Optional embedding retrieval now requires at least max(2048 MiB, 20% total RAM) unused according to this sample and CPU below 80%; missing or invalid telemetry fails closed to lexical + graph retrieval. Checks occur before the embed call and the model generation is rechecked. This is conservative, not a hardware reservation, pressure/swap/thermal measurement, or global model scheduler. No new process is explicitly started.
- Conversation evidence search now checks project policy before, during and after reads. Secure policy changes during a read can only be caught by subsequent checks; this is not native access control.
- Added real React rendering/interaction tests with synthetic storage, telemetry and local embedding service mocks, plus an immutable frontend typecheck job. The existing Chrome IndexedDB acceptance remains independent. Native M4 hardware and actual embedding inference are not simulated as verified.
- No new application dependency, external provider, package release, or paid runner. Thresholds are chosen conservative defaults; real target-device calibration remains required.
