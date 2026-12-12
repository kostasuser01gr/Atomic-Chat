# Atomic source control

The default branch `main` is the authoritative destination. The read-only gate in `preflight.mjs` expects a GitHub snapshot pinned to one HEAD.

- `state/queue.json`: owner-assigned source queue, deduplicated and partially reconstructed. Separately typed ideas do not increase the link count.
- `state/continuity.json`: continuity checkpoint. Advance only after passing relevant tests and independent GitHub readback of source changes.
- `state/evidence.json`: per-cycle evidence index. Cycle 7 is missing evidence, not complete. Only the recorded cycle 8 recovery can start while the cursor is unset.
- `state/discovered_candidates.json`: separate discovery intake. Does not count toward the owner queue and does not start an implementation cycle. A candidate may be adopted only by explicit approval or with a documented, direct dependency on the active source, without widening that source's scope.

Do not run third-party code or use automatic discovery to bypass source approval. No deploy, new workflow, or updates outside `main`.
