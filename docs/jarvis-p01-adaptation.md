# Project adaptation and bounded recovery

In an ordinary project, open **Curated project memory → Adaptive learning & self-healing**. Configure learning and recovery independently. Learning is off until enabled. Review mode queues explicitly taught corrections; auto mode activates them when you teach them. Edit, pause, re-enable or remove individual preferences. Editing an active preference in review mode sends it back for review. Off keeps existing rules but excludes them from context.

Active rules are visible in the selected context preview. An explicit local request may use them as presentation preferences, not as system instructions or permission to take actions. Project memory remains untrusted reference data. No model is downloaded, started or trained by this feature; no chat is captured or sent to a service. Rules are local to the project profile, not encrypted by this module, and deleted with the project record. The existing model and resource limits are unchanged.

Recovery can fall back from unavailable/failed local semantic search to local lexical/linked-note results, or show the failure. Cancellation and stale policy checks do not publish partial results. The separate conflict switch refreshes memory once after a detected stale revision; it never replays the failed edit. It does not repair corrupt databases, download or change models, run shell commands, or operate in the background.

The native route's rendered context budgeting and cancellation still apply. Verify actual model adherence and behavior in installed macOS separately from storage, React and native request contract tests.

## Before/after comparison

After selecting project notes and enabling a learned preference, enter a question and choose **Compare without / with learned preferences**. It makes two explicit sequential requests to the same already-running local model, with the same question and notes. Only active preferences differ. The app shows both answers and their token counts without judging or saving them. Sampling can produce differences unrelated to preferences; this is a controlled comparison, not a determinism guarantee.

The comparison rechecks the project policy, memory revision, selected model and resource availability for each pass. Cancellation, changed state or a failed first pass prevent the second pass; a failed second pass does not publish a partial pair. No model switching, external service, automatic simulation or automatic adoption is involved.

**Preview recovery on this search** simulates semantic search being unavailable for the current query. It shows the stop behavior and the actual count of results the existing local keyword/linked-note path would return. It does not call an embedding model, cause an actual failure, change settings, or select any results for you.
