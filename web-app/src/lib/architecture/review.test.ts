import { describe, expect, it } from 'vitest'
import { reviewArchitecture } from './review'

const nodes = ['app', 'api', 'db'].map((id) => ({ id, label: id.toUpperCase() }))
const client = { from: 'app', to: 'api' }
const db = { from: 'api', to: 'db', file: 'service/db.ts', line: 42 }
const run = (overrides: Record<string, unknown> = {}) => reviewArchitecture(JSON.stringify({
  version: 1, nodes, declared: [client], observed: [db], ...overrides,
}))

describe('project architecture review', () => {
  it('distinguishes omitted observed edges from unconfirmed declarations', () => {
    expect(run()).toMatchObject({ missing: [db], unconfirmed: [client] })
    expect(run({ observed: [db, { ...client, file: 'client.ts', line: 1 }] }).unconfirmed).toEqual([])
  })
  it('deduplicates evidence but preserves independent references', () => {
    const second = { ...db, line: 99 }
    expect(run({ observed: [db, db, second] }).missing).toEqual([db, second])
  })
  it('rejects duplicate nodes, duplicate edges and unknown endpoints', () => {
    expect(() => run({ nodes: [nodes[0], nodes[0]] })).toThrow(/unique/)
    expect(() => run({ declared: [client, client] })).toThrow(/duplicate/)
    expect(() => run({ observed: [{ ...db, to: 'alien' }] })).toThrow(/undeclared/)
  })
  it('rejects absolute paths, traversal, URLs and invalid line numbers', () => {
    for (const file of ['/etc/passwd', '../db.ts', 'x/../db.ts', 'https://x/db.ts'])
      expect(() => run({ observed: [{ ...db, file }] })).toThrow(/relative path/)
    expect(() => run({ observed: [{ ...db, line: 0 }] })).toThrow(/positive line/)
  })
  it('bounds resources and rejects unsupported versions', () => {
    expect(() => reviewArchitecture(' '.repeat(65537))).toThrow(/large/)
    expect(() => run({ version: 2 })).toThrow(/version/)
    expect(() => run({ nodes: Array(49).fill(nodes[0]) })).toThrow(/48/)
  })
})
