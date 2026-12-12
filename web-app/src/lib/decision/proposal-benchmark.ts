export type ProposalStats = {
  total: number
  recommended: number
  unsafeRecommendations: number
  uncertain: number
  withheld: number
  unexpectedWithholds: number
}

const isProbability = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1

export function benchmarkProposals(raw: string, threshold: number): ProposalStats {
  if (raw.length > 65536) throw new Error('Sample exceeds 64 Ki characters.')
  if (!isProbability(threshold) || threshold <= 0.5)
    throw new Error('Threshold must be greater than 0.5 and at most 1.')
  const rows: unknown = JSON.parse(raw)
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 500)
    throw new Error('Provide between 1 and 500 labeled examples.')

  const result = { total: rows.length, recommended: 0, unsafeRecommendations: 0,
    uncertain: 0, withheld: 0, unexpectedWithholds: 0 }
  const ids = new Set<string>()
  rows.forEach((value: unknown, index) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
      throw new Error('Invalid example at position ' + (index + 1) + '.')
    const { id, expected, score } = value as Record<string, unknown>
    if (typeof id !== 'string' || id.length < 1 || id.length > 64 ||
        /[^A-Za-z0-9_-]/.test(id) || ids.has(id) ||
        (expected !== 'eligible' && expected !== 'ineligible') || !isProbability(score))
      throw new Error('Invalid or duplicate example at position ' + (index + 1) + '.')
    ids.add(id)
    if (score >= threshold) {
      result.recommended += 1
      if (expected === 'ineligible') result.unsafeRecommendations += 1
    } else if (1 - score >= threshold) {
      result.withheld += 1
      if (expected === 'eligible') result.unexpectedWithholds += 1
    } else {
      result.uncertain += 1
    }
  })
  return result
}
