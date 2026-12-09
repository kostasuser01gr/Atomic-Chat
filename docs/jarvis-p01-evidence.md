# JARVIS P01.1 — Project evidence retrieval

Additive candidate against b7e74c5440383fae3d5645d0c6efe60841b759dd. No P00 packaging change.

## Implemented
- Project page user-initiated evidence search for ordinary projects; secure projects excluded from this UI.
- Existing persistent conversation store is read through the message service. No copied chat index, automatic ingestion, new storage, model/API request or tool execution.
- Source references include thread and message identifiers; plain text snippets are rendered without HTML interpretation.
- Accent-insensitive lexical search (not semantic embeddings), bounded to 12 latest project threads, last 100 returned messages per thread, 16,000 characters per message, 20 results. The existing message service may read full threads and may return an empty array on errors; the UI reports empty and incomplete reads instead of asserting exhaustive coverage.
- Only ready user/assistant text; no temporary chats, cross-project threads, reasoning blocks, attachments, or tool outputs. Cancellation stops between reads and discards stale UI results; it cannot abort the underlying service IPC.

## Verify
`node --test web-app/src/lib/jarvis/project-evidence.test.mjs`

Integration still requires frontend typecheck, browser/desktop verification, secure-environment boundary tests and full local hardware acceptance. This is not a complete P01: explicit curated memory, semantic index, durable project knowledge graph, model context assembly and native resource governor remain open. No new dependencies or lockfile changes.
