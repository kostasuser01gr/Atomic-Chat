# Atomic source ledger reconstruction

The default branch `main` is the authoritative destination for new records. The queue is a best-effort reconstruction from named public source inputs, not an export of the prior ledger. Entries blocked pending verification are not implemented. Review inaccessible sources and exclusions separately. The source manifest and hashes are checked by a read-only preflight, using GitHub observations pinned to a single HEAD. Do not fetch or execute code from queue entries blindly.

The historical report of cycle 7 and its reported commit are **not a GitHub acceptance receipt**. The previously used integration branch is not on this remote. No verified cycle-7 integration artifacts or test evidence were found on the destination at `d72af4e746c5915df6bad9063b54ab2376bac66b`. The actual `last_persisted_id` is unset, and the historical gap is recorded in `evidence/7/verification-gap.json`. The recovery policy permits only cycle 8 (`shutil`) under `READY_WITH_HISTORICAL_GAP` while the cursor is unset; it does not mark cycle 7 complete. Do not move the cursor until cycle 8 has code, passing relevant tests after the final change, and GitHub readback.

Tests for this change are detached in-memory preflight checks, not GitHub Actions or tests of the historical cycle.
