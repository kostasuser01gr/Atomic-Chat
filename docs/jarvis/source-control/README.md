# Atomic source ledger reconstruction

This branch is the authoritative destination for new records. The queue is a best-effort reconstruction from named public source inputs, not an export of the prior ledger. Entries blocked pending verification are not implemented. Review inaccessible sources and exclusions separately. The source manifest and hashes are checked by a read-only preflight, using GitHub observations pinned to a single HEAD. Do not fetch or execute code from queue entries blindly.

The historical report of cycle 7 and its reported commit are **not a GitHub acceptance receipt**. The previously used integration branch is not on this remote. No verified cycle-7 integration artifacts or test evidence were found on the destination at `4d3765deae2c086540f2b8987d944ebaea38d4f7`. The actual `last_persisted_id` is unset, and cycle 8 (`shutil`) must not start. Do not move the cursor until the code, tests after the final change and readback are all evidenced.

Tests for this change are detached in-memory preflight checks, not GitHub Actions or tests of the historical cycle.
