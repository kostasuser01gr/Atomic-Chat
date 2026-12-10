import { compileContext } from './project-memory.mjs'

export function makePreferenceComparison(snapshot, selected) {
  const withRules = compileContext(snapshot, selected)
  if (!withRules.includedNotes || !withRules.includedPreferences || !snapshot.adaptation) {
    throw Error('Select at least one note and enable a learned preference before comparing.')
  }
  const withoutRules = compileContext({
    ...snapshot,
    adaptation: {
      ...snapshot.adaptation,
      policy: { ...snapshot.adaptation.policy, learning: 'off' },
    },
  }, selected)
  return Object.freeze({
    baseline: withoutRules.text,
    treatment: withRules.text,
    includedPreferences: withRules.includedPreferences,
  })
}

export async function runPreferenceComparison(plan, { invokeLocal, verify, signal }) {
  // Runs are sequential and use the exact same caller-supplied question and
  // pinned target. A failed or cancelled run never publishes a partial pair.
  async function checkCurrent() {
    signal?.throwIfAborted()
    await verify()
    signal?.throwIfAborted()
  }

  await checkCurrent()
  const baseline = await invokeLocal(plan.baseline)
  await checkCurrent()
  const treatment = await invokeLocal(plan.treatment)
  await checkCurrent()
  return { baseline, treatment }
}
