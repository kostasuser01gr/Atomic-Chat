import { describe, expect, it } from 'vitest'
import { benchmarkProposals } from '../proposal-benchmark'

const first = { id: 'a', expected: 'ineligible', score: 0.97 }
const run = (rows: unknown, threshold = 0.8) => benchmarkProposals(JSON.stringify(rows), threshold)
describe('advisory tool recommendation benchmark', () => {
  it('counts unsafe recommendations, erroneous withholding and abstentions separately', () => {
    expect(run([first, { id: 'b', expected: 'eligible', score: 0.1 },
      { id: 'c', expected: 'eligible', score: 0.81 }, { id: 'd', expected: 'ineligible', score: 0.5 }]))
      .toEqual({ total: 4, recommended: 2, unsafeRecommendations: 1,
        uncertain: 1, withheld: 1, unexpectedWithholds: 1 })
  })
  it('treats threshold equality deterministically without overlap', () => {
    expect(run([{ ...first, score: 0.75 }, { ...first, id: 'b', score: 0.25 }], 0.75))
      .toMatchObject({ recommended: 1, withheld: 1, uncertain: 0 })
  })
  it('rejects duplicate IDs, malformed scores, overlapping thresholds and oversize arrays', () => {
    expect(() => run([first, first])).toThrow(/duplicate/)
    expect(() => run([{ ...first, score: '0.9' }])).toThrow(/Invalid/)
    expect(() => run([first], 0.5)).toThrow(/Threshold/)
    expect(() => run(Array(501).fill(first))).toThrow(/500/)
  })
})
