
function mayContinueRecovery(state, evidenceText, evidenceSha256, retained) {
  const pointer = state?.next_recovery;
  if (state?.last_persisted_id !== null || state?.last_applied_id !== 8 ||
      pointer?.cycle !== 9 || pointer?.source !== "https://docs.python.org/3/library/shutil.html" ||
      pointer?.state !== "regressed_after_restore" ||
      !/^[0-9a-f]{64}$/.test(evidenceSha256 ?? "") ||
      state?.historical_gap?.sha256 !== evidenceSha256 || retained?.reachableFromHead !== true) return false;
  try {
    const evidence = JSON.parse(evidenceText);
    const gap = evidence.cycles["7"];
    const previous = evidence.cycles["8"];
    if (evidence.schema !== "atomic.github-evidence.v1" ||
        gap?.status !== "missing_pending_verification" || gap?.verified_persisted !== false ||
        previous?.schema !== "atomic.github-implementation-receipt.v1" ||
        previous?.cycle !== 8 || previous?.source !== pointer.source || previous?.item !== "disk_usage" ||
        previous?.status !== "persisted_runtime_pending" || previous?.verified_persisted !== false ||
        previous?.runtime_tests?.status !== "NOT_RUN" ||
        !/^[0-9a-f]{40}$/.test(previous?.code_commit ?? "") ||
        previous.code_commit !== retained?.commit || previous.readback?.branch !== "main" ||
        previous.readback?.observed_head !== previous.code_commit) return false;
    const listed = previous.readback.artifacts;
    const expected = new Set(["scripts/atomic_output_capacity.py", "scripts/test-local-sidecars.py",
      "scripts/test_atomic_output_capacity.py", "docs/jarvis/source-control/cycle-8-output-capacity.md"]);
    return Array.isArray(listed) && listed.length === expected.size &&
      Array.isArray(retained.artifacts) && retained.artifacts.length === listed.length &&
      listed.every(a => expected.delete(a.path) && /^[0-9a-f]{64}$/.test(a.sha256) &&
        /^[0-9a-f]{40}$/.test(a.blob_sha) && retained.artifacts.some(b =>
          b.path === a.path && b.sha256 === a.sha256 && b.blob_sha === a.blob_sha));
  } catch { return false; }
}


// The caller supplies independent main ancestry and file observations for each
// runtime-pending receipt. Persisted bytes do not certify runtime behavior.
function mayContinueQueue(state, queueText, evidenceText, evidenceSha256, retainedCycles) {
  if (state?.last_persisted_id !== null || !Number.isSafeInteger(state?.last_applied_id) ||
      state.last_applied_id < 9 || state.next_recovery !== null ||
      !/^[0-9a-f]{64}$/.test(evidenceSha256 ?? "") ||
      state?.historical_gap?.sha256 !== evidenceSha256) return null;
  try {
    const evidence = JSON.parse(evidenceText);
    const gap = evidence.cycles["7"];
    if (evidence.schema !== "atomic.github-evidence.v1" ||
        gap?.cycle !== 7 || gap?.status !== "missing_pending_verification" ||
        gap?.verified_persisted !== false) return null;
    const pending = Object.values(evidence.cycles).filter(x => x.status === "persisted_runtime_pending");
    const observed = retainedCycles;
    if (!Array.isArray(observed) || observed.length !== pending.length ||
        ![8, 9, state.last_applied_id].every(id => pending.some(x => x.cycle === id))) return null;
    for (const receipt of pending) {
      const match = observed.find(x => x.cycle === receipt.cycle);
      const artifacts = receipt.readback?.artifacts;
      if (receipt.schema !== "atomic.github-implementation-receipt.v1" ||
          receipt.verified_persisted !== false || receipt.runtime_tests?.status !== "NOT_RUN" ||
          !/^[0-9a-f]{40}$/.test(receipt.code_commit ?? "") ||
          receipt.readback?.branch !== "main" || receipt.readback?.observed_head !== receipt.code_commit ||
          match?.commit !== receipt.code_commit || match.reachableFromHead !== true ||
          !Array.isArray(artifacts) || artifacts.length === 0 ||
          new Set(artifacts.map(x => x.path)).size !== artifacts.length ||
          !Array.isArray(match.artifacts) || match.artifacts.length !== artifacts.length ||
          !artifacts.every(a => /^[0-9a-f]{64}$/.test(a.sha256) &&
            /^[0-9a-f]{40}$/.test(a.blob_sha) && match.artifacts.some(b =>
              b.path === a.path && b.sha256 === a.sha256 && b.blob_sha === a.blob_sha))) return null;
    }
    const queue = JSON.parse(queueText);
    for (const status of ["regressed_after_restore", "partial_coverage", "ready_new"]) {
      const candidate = queue.sources.find(x => x.kind === "verified_source" &&
        (x.coverage === status || (status === "regressed_after_restore" && x.continuity === status)) &&
        !["blocked", "excluded", "persisted_runtime_pending", "verified_persisted"].includes(x.coverage));
      if (candidate) return { status: "READY_WITH_RUNTIME_PENDING", errors: [],
        nextCycle: state.last_applied_id + 1, nextSource: candidate.key };
    }
    return { status: "NO_ELIGIBLE_SOURCE", errors: [] };
  } catch { return null; }
}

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
export function preflight({ state, queueText, queueSha256, snapshot, checkpoint, gapText, gapSha256, retained, retainedCycles }) {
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
  if (!errors.length) {
    const result = mayContinueQueue(state, queueText, gapText, gapSha256, retainedCycles);
    if (result) return result;
  }
  if (!errors.length && mayContinueRecovery(state, gapText, gapSha256, retained)) {
    return { status: "READY_WITH_RUNTIME_PENDING", errors: [], nextCycle: 9 };
  }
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
