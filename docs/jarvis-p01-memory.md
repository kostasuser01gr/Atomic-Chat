# P01.2 — Curated project memory and graph seed

Parent: eeca800f6049ec353e4a9dfcfe2df39c93e30583. Scope: additive development candidate, no packaging or runtime distribution.

- Explicit typed notes (fact, decision, procedure, failure, goal); stable IDs, manual provenance, creation/update timestamps, revision-based compare-and-swap.
- IndexedDB in the app profile; per-project transactions and tombstones on project deletion. Purge precedes existing project deletion so a storage error prevents that workflow from falsely succeeding; if later project deletion fails, curated memory has already been purged. No IndexedDB support means no memory could have been created in that environment. Deleted-project tombstones contain no notes or links.
- Explicit directed graph edges, validated endpoints and types, duplicate rejection and incident-edge cleanup. Not an automatically extracted repository graph.
- Selected-context JSON preview, no model/tool calls, 6,000 UTF-16 code unit budget, whole-note admission. Not a tokenizer or automatic prompt injection.
- 100 notes/project, 120-character titles, 1,200-character notes, 200 relationships/project. No new runtime dependency.
- Ordinary-project UI checks secure policy before opening or mutating memory. UI is not a security sandbox; policy changes in another window and profile storage isolation require native validation. Data is not encrypted by this module; do not save credentials or sensitive records. No automatic transcript ingestion or upload. Notes remain local to the app profile, not CORSAIR or device sync by default.
- Tests: Node contracts and real headless Chrome IndexedDB acceptance with synthetic fixtures only. Native WebView, React rendering and full frontend typecheck remain unverified until separately executed.

Rollback: discard this development commit before promotion; no change to the foundation branch. Native profile data created later would require explicit cleanup.
