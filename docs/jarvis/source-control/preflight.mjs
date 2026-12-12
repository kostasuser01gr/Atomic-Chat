
function mayRecover(state, gapText, gapSha256) {
  const p = state?.historical_gap;
  const n = state?.next_recovery;
  if (state?.last_persisted_id !== null || state?.reported_historical_checkpoint !== 7 ||
      n?.cycle !== 8 || n?.source !== "https://docs.python.org/3/library/shutil.html" ||
      n?.state !== "regressed_after_restore" || p?.cycle !== 7 ||
      p?.recovery_exception !== 8 || p?.status !== "missing_pending_verification" ||
      p?.path !== "state/evidence.json" ||
      !/^[0-9a-f]{64}$/.test(gapSha256 ?? "") || p.sha256 !== gapSha256) return false;
  try {
    const index = JSON.parse(gapText);
    if (index?.schema !== "atomic.github-evidence.v1") return false;
    const gap = index?.cycles?.["7"];
    return gap?.schema === "atomic.github-verification-gap.v1" && gap.cycle === 7 &&
      gap.status === "missing_pending_verification" && gap.checked_branch === state.branch &&
      gap.verified_persisted === false;
  } catch { return false; }
}
// Read-only gate. The caller must fetch the snapshot and artifacts via GitHub,
// pin them to one branch HEAD, and independently verify the cited successful run.
export function preflight({ state, queueText, queueSha256, snapshot, checkpoint, gapText, gapSha256 }) {
  const errors = [];
  if (state?.schema !== "atomic.github-continuity.v1") errors.push("invalid_state");
  if (snapshot?.repository !== state?.repository || snapshot?.branch !== state?.branch ||
      !/^[0-9a-f]{40}$/.test(snapshot?.head ?? "") ||
      snapshot?.head !== snapshot?.readbackHead ||
      snapshot?.exclusiveRun !== true) errors.push("unverified_github_snapshot");
  if (!/^[0-9a-f]{64}$/.test(queueSha256 ?? "") ||
      queueSha256 !== state?.queue_sha256) errors.push("queue_checksum_mismatch");
  try {
    const queue = JSON.parse(queueText);
    const keys = new Set(), hashes = new Set();
    if (queue.schema !== "atomic.github-queue.v1" || !Array.isArray(queue.sources)) throw Error();
    for (const row of queue.sources) {
      if (!row.key || !/^[0-9a-f]{64}$/.test(row.sha256) || keys.has(row.key) ||
          hashes.has(row.sha256)) throw Error();
      keys.add(row.key); hashes.add(row.sha256);
    }
  } catch { errors.push("invalid_or_duplicate_queue"); }
  const id = state?.last_persisted_id;
  if (!errors.length && mayRecover(state, gapText, gapSha256)) {
    return { status: "READY_WITH_HISTORICAL_GAP", errors: [], nextCycle: 8 };
  }
  if (!Number.isSafeInteger(id) || id < 0 || checkpoint?.cycle !== id) {
    errors.push("missing_or_invalid_persisted_id");
  } else if (!/^[0-9a-f]{40}$/.test(checkpoint?.commit ?? "") ||
      checkpoint?.reachableFromHead !== true ||
      checkpoint?.checksCommit !== checkpoint?.commit ||
      checkpoint?.checksConclusion !== "success" ||
      !Array.isArray(checkpoint?.artifacts) || checkpoint.artifacts.length === 0 ||
      checkpoint.artifacts.some(a => !/^[0-9a-f]{64}$/.test(a.expected ?? "") ||
        a.expected !== a.readback) ||
      checkpoint?.receiptSha256 !== state?.checkpoint_receipt_sha256 ||
      !/^[0-9a-f]{64}$/.test(checkpoint?.receiptSha256 ?? "")) {
    errors.push("unverified_checkpoint_evidence");
  }
  return { status: errors.length ? "BLOCKED" : "PASS", errors };
}
