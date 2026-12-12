import { describe, expect, it } from 'vitest'
import { reviewLoraBase } from '../lora-base-review'

const first = 'a'.repeat(64), second = 'b'.repeat(64)
describe('LoRA base fingerprint comparison', () => {
  it('accepts case and line-ending variations', () => {
    expect(reviewLoraBase(first + '\n' + second, first.toUpperCase() + '\r\n' + second))
      .toEqual({ kind: 'matching-hashes', count: 2 })
  })
  it('reports the exact one-based shard positions and detects reorder', () => {
    expect(reviewLoraBase(first + '\n' + second, second + '\n' + first))
      .toEqual({ kind: 'different-hashes', shardNumbers: [1, 2] })
  })
  it('does not silently accept omitted shards', () => {
    expect(reviewLoraBase(first + '\n' + second, first))
      .toEqual({ kind: 'different-count', expected: 2, actual: 1 })
  })
  it('rejects missing inputs, short hashes and oversized manifests', () => {
    expect(() => reviewLoraBase('', second)).toThrow()
    expect(() => reviewLoraBase('a1', second)).toThrow()
    expect(() => reviewLoraBase(Array(33).fill(first).join('\n'), second)).toThrow()
  })
})
