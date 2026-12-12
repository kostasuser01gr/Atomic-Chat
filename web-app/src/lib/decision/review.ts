/**
 * Offline review of bounded AnyJev-style results supplied by the user.
 * Normalized scores are advisory, not calibrated risk or tool authority.
 */
export const DECISION_REVIEW_MAX_CHARS = 32_768
export type DecisionReview =
  | { kind: 'invalid' }
  | { kind: 'abstain' }
  | { kind: 'recommendation'; answer: string; lowestScore: number }

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function reviewDecisionJson(raw: string): DecisionReview {
  if (!raw.trim() || raw.length > DECISION_REVIEW_MAX_CHARS) return { kind: 'invalid' }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { kind: 'invalid' }
  }
  const results: unknown[] = Array.isArray(parsed) ? parsed : [parsed]
  if (!results.length || results.length > 8) return { kind: 'invalid' }

  let labels: string[] | undefined
  let agreed: string | undefined
  let lowestScore = 1
  let shouldAbstain = false
  for (const result of results) {
    if (!record(result) || !record(result.probs)) return { kind: 'invalid' }
    const answer = typeof result.answer === 'string' ? result.answer :
      typeof result.answer === 'number' && Number.isSafeInteger(result.answer) ? String(result.answer) : null
    if (answer === null) return { kind: 'invalid' }
    const keys = Object.keys(result.probs).sort()
    if (keys.length < 2 || keys.length > 16 ||
        keys.some(key => !key.trim() || key.length > 96 || /[\u0000-\u001f\u007f]/u.test(key)) ||
        (labels && (keys.length !== labels.length || keys.some((key, i) => key !== labels?.[i]))))
      return { kind: 'invalid' }
    labels = keys

    const scores: Array<[string, number]> = []
    let total = 0
    for (const key of keys) {
      const value = result.probs[key]
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1)
        return { kind: 'invalid' }
      scores.push([key, value])
      total += value
    }
    scores.sort((a, b) => b[1] - a[1])
    const [top, runnerUp] = scores
    if (!top || !runnerUp || Math.abs(total - 1) > 0.001 ||
        !scores.some(([key, value]) => key === answer && value === top[1]))
      return { kind: 'invalid' }
    if (agreed !== undefined && agreed !== top[0]) shouldAbstain = true
    if (top[1] < 0.8 || top[1] - runnerUp[1] < 0.2) shouldAbstain = true
    agreed = top[0]
    lowestScore = Math.min(lowestScore, top[1])
  }
  return shouldAbstain || agreed === undefined
    ? { kind: 'abstain' }
    : { kind: 'recommendation', answer: agreed, lowestScore }
}
