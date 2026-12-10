const modes = ['off', 'review', 'auto']
const searches = ['off', 'lexical']
export const defaultAdaptivePolicy = Object.freeze({ learning: 'off', searchRecovery: 'lexical', refreshAfterConflict: false })
export const adaptivePolicy = state => state.adaptation?.policy ?? defaultAdaptivePolicy
const check = (v, m) => { if (!v) throw Error(m) }
const noExtra = (v, keys) => v && typeof v === 'object' && !Array.isArray(v)
  && Object.keys(v).sort().join(',') === [...keys].sort().join(',')
const validText = s => typeof s === 'string' && !!s.trim() && s === s.trim()
const keyOf = s => s.normalize('NFKC').replace(/\s+/gu, ' ').toLowerCase()
export function validateAdaptation(value) {
  check(noExtra(value, ['policy', 'rules']) && noExtra(value.policy, Object.keys(defaultAdaptivePolicy))
    && modes.includes(value.policy.learning) && searches.includes(value.policy.searchRecovery)
    && typeof value.policy.refreshAfterConflict === 'boolean' && Array.isArray(value.rules), 'Invalid project adaptation settings')
  const ids = new Set(), texts = new Set()
  for (const r of value.rules) {
    check(noExtra(r, ['id', 'text', 'state']) && typeof r.id === 'string' && r.id.length > 0 && r.id.length <= 200
      && !ids.has(r.id) && validText(r.text) && ['pending', 'active', 'paused'].includes(r.state)
      && !texts.has(keyOf(r.text)), 'Invalid or duplicate adaptive rule')
    ids.add(r.id); texts.add(keyOf(r.text))
  }
  return value
}
export function changeAdaptation(state, action, id) {
  const prior = state.adaptation ?? { policy: defaultAdaptivePolicy, rules: [] }
  const next = structuredClone(prior)
  if (action.type === 'adaptive-settings') {
    next.policy = structuredClone(action.policy)
  } else if (action.type === 'adaptive-feedback') {
    check(next.policy.learning !== 'off', 'Adaptive learning is off')
    const text = typeof action.text === 'string' ? action.text.trim() : ''
    check(validText(text), 'Enter a correction to teach')
    next.rules.push({ id, text, state: next.policy.learning === 'auto' ? 'active' : 'pending' })
  } else {
    const index = next.rules.findIndex(rule => rule.id === action.id)
    check(index >= 0, 'Adaptive rule not found')
    if (action.type === 'adaptive-remove') next.rules.splice(index, 1)
    else if (action.type === 'adaptive-edit') {
      const text = typeof action.text === 'string' ? action.text.trim() : ''
      check(validText(text), 'Enter non-empty correction text')
      // Edits are explicit but must be reviewed again if project policy requires it.
      const current = next.rules[index]
      next.rules[index] = { ...current, text, state: current.state === 'active' && next.policy.learning === 'review' ? 'pending' : current.state }
    } else if (action.type === 'adaptive-rule-state') {
      next.rules[index].state = action.status
    } else throw Error('Unknown adaptive change')
  }
  return validateAdaptation(next)
}
export function activeAdaptiveRules(state) {
  if (state.deleted || adaptivePolicy(state).learning === 'off') return []
  return (state.adaptation?.rules ?? []).filter(r => r.state === 'active').map(({id, text}) => ({id, text}))
}
export function canRecoverSearch(state, signal) {
  return !state.deleted && !signal?.aborted && adaptivePolicy(state).searchRecovery === 'lexical'
}
export function canRefreshConflict(state, error) {
  return !state.deleted && adaptivePolicy(state).refreshAfterConflict === true && error?.name === 'ProjectMemoryConflictError'
}
