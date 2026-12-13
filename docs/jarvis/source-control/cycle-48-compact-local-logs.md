# Cycle 48: compact local API logs

[RTK README](https://github.com/rtk-ai/rtk/blob/771733e79b5c1b654554a9344cabd14c75f32db1/README.md), Apache-2.0, is inspiration for a compact, reversible view of existing output. No RTK dependency or code was copied.

The local API logs page optionally combines consecutive entries with identical level, target and message no more than ten seconds from the first entry. The count and first/last timestamp remain visible. Distinct, invalid or out-of-order records remain separate. The default and the unchecked view are raw. No log writes, export, storage, command execution or network changes.

Tests cover exact repeats, restoration of the raw view, differing levels/targets, invalid times, ordering and per-group bounds.
