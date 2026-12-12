/**
 * Validate that a batch presents one dense, finite, consistently sized vector
 * per original request item. Shape alone is never proof of a shared model
 * space; the caller must keep model identity separate from dimension.
 */
export function decodeEmbeddingBatch(body: unknown, inputCount: number): number[][] {
  const invalid = (reason: string): never => {
    throw new Error(`Invalid embedding batch: ${reason}`)
  }
  if (!Number.isSafeInteger(inputCount) || inputCount < 1) {
    return invalid('invalid input count')
  }
  const data = body && typeof body === 'object' && 'data' in body ? body.data : null
  if (!Array.isArray(data) || data.length !== inputCount) {
    return invalid('one vector is required per input')
  }
  const result: number[][] = new Array(inputCount)
  let dimension: number | undefined
  for (const entry of data) {
    if (!entry || typeof entry !== 'object') return invalid('invalid entry')
    const { index, embedding } = entry
    if (!Number.isInteger(index) || index < 0 || index >= inputCount ||
        Object.prototype.hasOwnProperty.call(result, index)) {
      return invalid('invalid or duplicate input index')
    }
    if (!Array.isArray(embedding) || embedding.length === 0 ||
        (dimension !== undefined && embedding.length !== dimension)) {
      return invalid('empty or inconsistent vector dimensions')
    }
    for (let i = 0; i < embedding.length; i++) {
      if (!Number.isFinite(embedding[i])) return invalid('non-finite vector component')
    }
    dimension = embedding.length
    result[index] = [...embedding]
  }
  return result
}
