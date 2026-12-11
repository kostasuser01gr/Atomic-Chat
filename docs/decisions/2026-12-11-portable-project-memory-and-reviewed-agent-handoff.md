---
date: 2026-12-11
title: "Make curated project memory portable and hand off tasks explicitly"
---

# 2026-12-11 — Make curated project memory portable and hand off tasks explicitly

- **Context:** The project memory and the existing desktop Agent composer have separate persistence and controls. A same-profile restart did not prove that the project memory could be restored into a separate profile.
- **Decision:** Export a versioned local JSON file with a SHA-256 integrity check. Import it only into empty ordinary-project memory, using the existing single-record transaction; preserve linked task sources, Canvas versions, preferences, checkpoints and repository inspection data. Connect the task board to the existing project Agent composer through an explicit unsent draft and never replace an existing draft. Reuse the read-only conversation search for an opt-in scan across ordinary projects.
- **Consequences:** The file is not encrypted or authenticated, is limited to 16 MiB, and carries no chats, attachments, model files or account settings. Restore neither overwrites nor merges existing memory. The Agent bridge does not change approvals or run anything. Cross-project search processes up to 120 recent conversations and reports the cutoff; secure, temporary and unassigned conversations are excluded.
- **Owner:** team.
- **Links:** `web-app/src/lib/jarvis/project-memory.mjs`, `web-app/src/containers/ProjectBackupPanel.tsx`, `web-app/src/containers/ProjectTasksPanel.tsx`, `web-app/src/containers/ProjectEvidencePanel.tsx`.

Local verification:

```sh
node --test web-app/src/lib/jarvis/*.test.mjs scripts/jarvis-repository-export.test.mjs scripts/jarvis-local-coder-benchmark.test.mjs
JARVIS_CHROME=/path/to/chromium node scripts/jarvis-project-backup-browser-test.mjs
```
