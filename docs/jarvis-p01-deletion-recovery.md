# P01 — Project deletion recovery

Parent 3b44c2728e562ba7c538b9e368418e145cc71682; native and frontend CI 48244105092 succeeded. Scope is correction of an existing deletion failure mode, not a new product feature or usage limit.

Before: hooks purged IndexedDB memory before the project write, and the project service swallowed localStorage read/write exceptions. After: the existing project storage record saves folder removal and a pending memory-cleanup ID in the same verified write. Only that explicit journal authorizes the IndexedDB tombstone. Failed project writes and invalid reads cannot initiate cleanup. Pending cleanup survives a process exit; getProjects attempts recovery once per call, preserving the journal on failure. Other project updates preserve the journal; an unresolved deletion ID cannot be reinserted by a stale snapshot. Reorder uses a fresh persisted list and publishes only after successful storage write.

No deletion is performed against the user's live data by this change or its tests. The recovery tests use isolated synthetic fixtures. No new note/model limits, dependencies, cloud service, packaging change or deployment.

Limitations: localStorage and IndexedDB are separate systems, not a single ACID transaction. Concurrent writers outside this service or old application versions are not coordinated by a cross-process lock; a stale writer can still conflict. Existing deletion of associated chat threads is not transactional across the backend and project storage; this fix specifically protects curated memory from premature purge. When cleanup fails after folder removal, the folder removal remains committed and the error explicitly says cleanup is pending. The journal stores project IDs, not copied note content.

Earlier P01 hard caps (100 notes, 200 links, 12 candidates, fixed output budgets, GGUF-only native route, CPU/RAM heuristics) were implementation choices rather than independently user-stated product requirements. Do not promote them to owner requirements or extend them. The explicitly requested 8 GB model limit and zero additional cost remain. This scoped repair does not silently redesign the prior verified modules.
