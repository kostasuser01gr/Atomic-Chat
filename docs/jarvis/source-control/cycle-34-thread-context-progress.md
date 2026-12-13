# Cycle 34 — Scope context progress to the visible conversation

Source: [AG-UI 1.0 Activity Events](https://github.com/ag-ui-protocol/ag-ui/blob/a22e1f3e0e8518701f8c40fe9c6e2494433ef021/docs/spec/1.0/events/activity.mdx), MIT. Adapted the principle of scoped activity ownership to Atomic's existing chat context indicator, without adding an AG-UI transport or dependency.

When activity is explicitly tagged for another thread, or has no thread attribution, a thread view no longer uses the global engine count for that activity. It retains existing generic phase wording. Non-finite, negative processed, and non-positive total counts are not rendered as a percentage. A valid matching activity retains the existing progress UI.

This prevents display on explicit ownership mismatches. It does not introduce per-run engine telemetry or establish provenance for the global counter within a matching activity. Authored Vitest cases cover cross-thread transitions, missing attribution, invalid counters and matched activity. Runtime execution remains pending.
