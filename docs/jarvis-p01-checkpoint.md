# P01.7 — Durable project checkpoint

Parent: a4a4c1c598f1cc54471190e66ea6847d42ed2856. Prior evidence: Actions run 48239947425: Node 5 suites, Chrome 9/9, React 6/6, TypeScript pass. Foundation unchanged.

This candidate adds an optional checkpoint field to the existing IndexedDB record (no database version change). It stores goal, completed work, blocker, next action, status, repository + full commit SHA pair and evidence reference. All are explicitly user-reported; reference syntax is validated, but repository existence, commit validity and CI outcome are not automatically attested. A reported complete state requires a completed-work description and evidence reference with no next action/blocker.

Checkpoint save/clear share the existing project revision, transactional mutation and tombstone. Old records without checkpoint remain valid. Notes and links are retained; project purge removes checkpoint too. UI reopens saved state and allows explicit editing; it never starts tasks. Checkpoint is not silently included in context or transmitted. Context remains reviewed clipboard copy. Local profile data is not encrypted by this module; avoid secrets or sensitive records.

Verification: unit lifecycle/provenance checks, two separate Chrome processes using a disposable identical profile and origin, React UI checks with synthetic data, TypeScript. No native Tauri or actual model acceptance implied. Rollback before promotion by reverting candidate; old code does not understand new checkpoint semantics, so do not roll back a used profile without backup. No new dependencies or paid services.

Open: actual target Mac runtime, actual embeddings quality/inference, full frontend production build, OS-wide resource governance, automated repository evidence ingestion and safe model-context integration. Full completion not claimed.
