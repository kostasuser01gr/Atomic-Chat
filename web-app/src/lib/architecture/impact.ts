import type { ArchitectureReview } from './review'

/** In v1, from depends on to. Include observed edges missing from the diagram;
 * keep declared-only edges separate from evidence-backed reachability. */
export function impactOf(review: ArchitectureReview, target: string) {
  if (!review.nodes.some(({ id }) => id === target)) return []
  const unconfirmed = new Set(review.unconfirmed.map(({ from, to }) => from + ':' + to))
  const edges = [...review.declared, ...review.missing]
  function distances(observedOnly: boolean) {
    const incoming = new Map<string, Set<string>>()
    for (const { from, to } of edges) {
      if (observedOnly && unconfirmed.has(from + ':' + to)) continue
      const next = incoming.get(to) ?? new Set<string>()
      next.add(from)
      incoming.set(to, next)
    }
    const seen = new Map([[target, 0]])
    const queue = [target]
    for (let i = 0; i < queue.length; i++) {
      const current = queue[i]
      for (const from of incoming.get(current) ?? []) {
        if (seen.has(from)) continue
        seen.set(from, (seen.get(current) ?? 0) + 1)
        queue.push(from)
      }
    }
    return seen
  }
  const possible = distances(false)
  const observed = distances(true)
  return review.nodes.flatMap(({ id, label }) => {
    const hops = possible.get(id)
    return id !== target && hops !== undefined
      ? [{ id, label, hops, observedHops: observed.get(id) ?? null }]
      : []
  }).sort((a, b) => a.hops - b.hops || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}
