const fold = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim()

const split = (value: string) => value.split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** Rank existing model IDs only; do not generate or select a model. */
export function rankModelSuggestions(models: string[], input: string): string[] {
  const query = fold(input.slice(0, 256))
  if (!query) return models
  const terms = [...new Set(split(query))]
  const score = (name: string) => {
    const value = fold(name)
    if (value === query) return 4
    if (value.startsWith(query)) return 3
    if (value.includes(query)) return 2
    if (!terms.length || terms.length > 12) return 0
    const parts = split(value)
    return terms.every((term) => parts.some((part) => part.startsWith(term))) ? 1 : 0
  }
  return models.map((name, index) => ({ name, index, rank: score(name) }))
    .filter(({ rank }) => rank > 0)
    .sort((a, b) => b.rank - a.rank || a.index - b.index)
    .map(({ name }) => name)
}
