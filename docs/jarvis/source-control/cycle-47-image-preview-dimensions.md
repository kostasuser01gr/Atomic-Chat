# Atomic source cycle 47: Squoosh-inspired image dimensions

Primary source: [Squoosh](https://squoosh.app/) and its [Apache-2.0 README](https://github.com/GoogleChromeLabs/squoosh/blob/e8d35e0fb66eb16eff6fe8fc773eabcbb7128de3/README.md). Only the inspect-in-place pattern is adopted. No upstream code or codecs were copied.

The existing chat attachment dialog labels an image with its decoded intrinsic width and height after the preview's existing load succeeds. No second decode, read, request, telemetry, upload, recompression or write is added. Invalid dimensions and failed or replaced images do not expose a stale label. Original files and send behavior are unchanged.

The dialog test simulates load, valid and missing intrinsic dimensions, an image failure and switching to a new source. Fixture images are synthetic. Workflow and runtime test status are recorded in state/evidence.json.
