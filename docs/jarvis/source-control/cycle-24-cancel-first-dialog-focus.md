# Cycle 24: cancel-first confirmation

Primary source: [Radix Alert Dialog implementation (MIT)](https://github.com/radix-ui/primitives/blob/a45c1dfac45c50e0ccfb0a1f6c3b7dae16e82ef1/packages/react/alert-dialog/src/alert-dialog.tsx).
The upstream interaction sends initial focus to Cancel. Atomic applies that
pattern to its existing project, conversation and message deletion dialogs and
to project index file removal. The confirmation buttons still support standard
keyboard activation when deliberately focused, through native button behavior,
rather than separate Enter handlers. No callback or permissions semantics
changed; no dependency was added and no data was deleted in this cycle.

Regression tests are checked in, but no eligible existing workflow executes them
under the GitHub-only boundary. This does not certify other dialogs.
