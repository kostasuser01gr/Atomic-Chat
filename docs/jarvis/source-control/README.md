# Atomic source control

The default branch `main` is the authoritative destination. The read-only gate in `preflight.mjs` expects a GitHub snapshot pinned to one HEAD.

- `state/queue.json`: owner-assigned source queue, deduplicated and partially reconstructed. Separately typed ideas do not increase the link count.
- `state/continuity.json`: continuity checkpoints. The applied cursor advances after independent GitHub readback; the verified cursor also requires passing runtime tests.
- `state/evidence.json`: per-cycle evidence index. Cycle 7 is missing evidence, not complete. The recovery and subsequent source cycles can advance with independently observed main ancestry and exact artifact checksums. Runtime certification remains pending until tests pass.
- `state/discovered_candidates.json`: separate discovery intake. Does not count toward the owner queue and does not start an implementation cycle. A candidate may be adopted only by explicit approval or with a documented, direct dependency on the active source, without widening that source's scope.

Do not run third-party code or use automatic discovery to bypass source approval. No deploy, new workflow, or updates outside `main`.
