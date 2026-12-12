import { describe, expect, it } from 'vitest'
import { rankModelSuggestions } from '../model-suggestion-search'

describe('rankModelSuggestions', () => {
  it('orders exact, prefix and substring matches without mutating candidates', () => {
    const names = ['acme/qwen', 'qwen2.5', 'QWEN', 'qwen3']
    expect(rankModelSuggestions(names, ' qwen ')).toEqual(['QWEN', 'qwen2.5', 'qwen3', 'acme/qwen'])
    expect(names).toEqual(['acme/qwen', 'qwen2.5', 'QWEN', 'qwen3'])
  })

  it('combines reversed model identifier parts and keeps original spelling', () => {
    expect(rankModelSuggestions(['Qwen3:4b', 'Qwen3:8b', 'llama:4b'], '4b qwen')).toEqual(['Qwen3:4b'])
    expect(rankModelSuggestions(['Élan', 'Other'], 'elan')).toEqual(['Élan'])
  })

  it('keeps stable order on empty search and does not invent matches', () => {
    const names = ['First', 'Second']
    expect(rankModelSuggestions(names, '  ')).toBe(names)
    expect(rankModelSuggestions(names, 'not found')).toEqual([])
    expect(rankModelSuggestions(['a+b', 'ab'], '+')).toEqual(['a+b'])
  })
})
