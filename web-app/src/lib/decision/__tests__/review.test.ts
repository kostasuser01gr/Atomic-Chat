import { describe, expect, it } from 'vitest'
import { DECISION_REVIEW_MAX_CHARS, reviewDecisionJson } from '../review'

const verdict = (answer: string, probs: Record<string, number>) => ({ answer, probs })
const review = (result: unknown) => reviewDecisionJson(JSON.stringify(result))

describe('offline decision review', () => {
  it('accepts stable recommendations by label even when order changes', () => {
    expect(review([verdict('yes', { yes: 0.91, no: 0.09 }),
      verdict('yes', { no: 0.15, yes: 0.85 })]))
      .toEqual({ kind: 'recommendation', answer: 'yes', lowestScore: 0.85 })
  })

  it('matches integer score answers to their JSON label', () => {
    expect(review({ answer: 2, probs: { 1: 0.05, 2: 0.9, 3: 0.05 } }))
      .toEqual({ kind: 'recommendation', answer: '2', lowestScore: 0.9 })
  })

  it('abstains on ties, disagreements and weak scores', () => {
    expect(review(verdict('yes', { yes: 0.5, no: 0.5 }))).toEqual({ kind: 'abstain' })
    expect(review(verdict('yes', { yes: 0.75, no: 0.25 }))).toEqual({ kind: 'abstain' })
    expect(review([verdict('yes', { yes: 0.9, no: 0.1 }),
      verdict('no', { yes: 0.1, no: 0.9 })])).toEqual({ kind: 'abstain' })
  })

  it('rejects invalid distributions or an answer that is not the top choice', () => {
    for (const v of [
      verdict('yes', { yes: 0.9, no: 0.2 }),
      verdict('yes', { yes: 1.1, no: -0.1 }),
      verdict('no', { yes: 0.9, no: 0.1 }),
      [verdict('yes', { yes: 0.9, no: 0.1 }), verdict('yes', { yes: 0.9, maybe: 0.1 })],
      [],
      Array(9).fill(verdict('yes', { yes: 0.9, no: 0.1 })),
    ]) expect(review(v)).toEqual({ kind: 'invalid' })
    expect(reviewDecisionJson('x'.repeat(DECISION_REVIEW_MAX_CHARS + 1)))
      .toEqual({ kind: 'invalid' })
  })
})
