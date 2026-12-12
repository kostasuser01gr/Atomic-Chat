export type Component = { id: string; label: string }
export type Dependency = { from: string; to: string }
export type ObservedDependency = Dependency & { file: string; line: number }
export type ArchitectureReview = {
  nodes: Component[]
  declared: Dependency[]
  missing: ObservedDependency[]
  unconfirmed: Dependency[]
}

const idPattern = /^[a-zA-Z0-9_-]{1,48}$/
const filePattern = /^[a-zA-Z0-9_.@-]+(?:\/[a-zA-Z0-9_.@-]+)*$/

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Expected an object.')
  return value as Record<string, unknown>
}

function bounded(value: unknown, limit: number, name: string): unknown[] {
  if (!Array.isArray(value) || value.length > limit)
    throw new Error(name + ' must be an array with at most ' + limit + ' items.')
  return value
}

const key = (edge: Dependency) => edge.from + ':' + edge.to

export function reviewArchitecture(input: string): ArchitectureReview {
  if (input.length > 65536) throw new Error('The review input is too large.')
  const spec = record(JSON.parse(input))
  if (spec.version !== 1) throw new Error('Expected architecture spec version 1.')

  const ids = new Set<string>()
  const nodes = bounded(spec.nodes, 48, 'nodes').map((value) => {
    const { id, label } = record(value)
    if (typeof id !== 'string' || !idPattern.test(id) || ids.has(id))
      throw new Error('Each component needs a unique valid ID.')
    if (typeof label !== 'string' || !label.trim() || label.length > 80)
      throw new Error('Each component needs a label of 1–80 characters.')
    ids.add(id)
    return { id, label: label.trim() }
  })
  if (!nodes.length) throw new Error('At least one component is required.')

  function dependency(value: unknown): Dependency {
    const { from, to } = record(value)
    if (typeof from !== 'string' || typeof to !== 'string' ||
      !ids.has(from) || !ids.has(to))
      throw new Error('A dependency refers to an undeclared component.')
    return { from, to }
  }

  const declared = bounded(spec.declared, 192, 'declared').map(dependency)
  const declaredKeys = new Set(declared.map(key))
  if (declaredKeys.size !== declared.length)
    throw new Error('The diagram contains duplicate dependencies.')

  const observedKeys = new Set<string>()
  const evidenceKeys = new Set<string>()
  const missing: ObservedDependency[] = []
  for (const value of bounded(spec.observed, 192, 'observed')) {
    const edge = dependency(value)
    const { file, line } = record(value)
    if (typeof file !== 'string' || file.length > 240 ||
        !filePattern.test(file) || file.split('/').some((part) => part === '.' || part === '..') ||
        typeof line !== 'number' || !Number.isSafeInteger(line) || line < 1)
      throw new Error('Evidence needs a repository-relative path and a positive line number.')
    const evidenceKey = key(edge) + ':' + file + ':' + line
    if (evidenceKeys.has(evidenceKey)) continue
    evidenceKeys.add(evidenceKey)
    observedKeys.add(key(edge))
    if (!declaredKeys.has(key(edge))) missing.push({ ...edge, file, line })
  }

  return { nodes, declared, missing, unconfirmed: declared.filter((edge) => !observedKeys.has(key(edge))) }
}
