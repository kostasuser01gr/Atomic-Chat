# P01 — Owner constraint reconciliation: storage and retrieval

Parent b3d7b0ce3372a6a15e6abfb070a2e7457e725c04. Scope: remove earlier assistant-selected product capacities and ensure the imported committed source integrity check runs at the actual persistence boundary.

Removed fixed 100-note, 200-relationship, 120-character title and 1,200-character note storage limits. The data schema, stable identity, project isolation, revision checks, valid typed links and transactional tombstones remain. The actual storage quota and available device resources still apply. The selected context preview remains budgeted and reports omitted notes; model-context and native output limits are separate unresolved items.

Lexical search no longer cuts query terms or graph results to the earlier fixed candidate counts. All matching notes and their immediate linked neighbors are accessible, with UI result pagination rather than result truncation. Semantic memory retrieval scores every note, using sequential transport batches and full-text segmentation, not first-12 candidate selection or first-1,000-character truncation. The existing model admission and request guard are reused. Existing one-hop graph semantics are preserved; this is not a full universal code dependency graph.

Committed source import now verifies Git blob hashes in writeProjectMemory, before durable storage mutation, not just at the UI boundary. A failed hash check leaves the revision unchanged. This verifies blob identity, not the claimed remote commit/tree identity. Tests cover old-cap regressions, complete multi-batch search, cancellation, and actual browser process restart with source content and rejection of tampered blobs.

No new dependency, paid API, deployment or new product capacity limit. Remaining decisions from previous cycles include fixed context preview/model output/time budgets, ready-model restrictions, telemetry thresholds, limited history scanning and actual target-device runtime acceptance. No claim of full scope closure.
