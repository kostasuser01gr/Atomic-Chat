import { describe, expect, it } from 'vitest'
import { reviewArchitecture } from '@/lib/architecture/review'
import { impactOf } from '@/lib/architecture/impact'

describe('impactOf', () => {
  it('distinguishes confirmed, declared-only and observed-but-undeclared paths and terminates on cycles', () => {
    const nodes = ['api', 'ui', 'worker', 'config', 'isolated'].map((id) => ({ id, label: id }))
    const observed = [
      { from: 'ui', to: 'api', file: 'ui.ts', line: 1 },
      { from: 'api', to: 'ui', file: 'api.ts', line: 1 },
      { from: 'worker', to: 'ui', file: 'worker.ts', line: 1 },
    ]
    const declared = [{ from: 'ui', to: 'api' }, { from: 'config', to: 'api' }]
    const review = reviewArchitecture(JSON.stringify({version: 1, nodes, observed, declared}))
    expect(impactOf(review, 'api')).toEqual([
      { id: 'config', label: 'config', hops: 1, observedHops: null },
      { id: 'ui', label: 'ui', hops: 1, observedHops: 1 },
      { id: 'worker', label: 'worker', hops: 2, observedHops: 2 },
    ])
    expect(impactOf(review, 'isolated')).toEqual([])
    expect(impactOf(review, 'absent')).toEqual([])
  })
})
