// Read-only gate. The caller must fetch the snapshot and artifacts via GitHub,
// pin them to one branch HEAD, and independently verify the cited successful run.
export function preflight({ state, queueText, queueSha256, snapshot, checkpoint }) {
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
