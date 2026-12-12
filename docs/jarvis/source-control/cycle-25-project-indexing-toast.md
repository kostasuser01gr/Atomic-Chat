# Cycle 25: one progress notification per project indexing batch

Primary source: [Sonner state API implementation (MIT)](https://github.com/emilkowalski/sonner/blob/8e4662b39255120b62138312058f5d77c0139a5e/src/state.ts).
The installed Sonner package already supports updating a toast by its identifier.
The existing Project Files flow starts a progress toast for accepted work,
then updates that same toast with success or failure. Each batch gets its own
ID, and the ongoing upload state, index and validation are unchanged. No file
paths are added to the progress notification. This change does not add a
dependency or affect the provider.

Regression tests are checked in; no suitable existing workflow is available
under the GitHub-only boundary.
