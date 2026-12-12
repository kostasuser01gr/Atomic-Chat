const SHA = /^[a-fA-F0-9]{64}$/

function parseFingerprints(raw: string): string[] {
  if (raw.length > 2300) throw new Error('Provide at most 32 shard hashes.')
  const list = raw.trim().split(/\s+/)
  if (list.length > 32 || list.some((item) => !SHA.test(item)))
    throw new Error('Use one complete SHA-256 per shard, in shard order.')
  return list.map((item) => item.toLowerCase())
}

export type BaseReview =
  | { kind: 'different-count'; expected: number; actual: number }
  | { kind: 'different-hashes'; shardNumbers: number[] }
  | { kind: 'matching-hashes'; count: number }

/** Compares separately obtained hashes, without verifying files or trust. */
export function reviewLoraBase(recorded: string, candidate: string): BaseReview {
  const expected = parseFingerprints(recorded)
  const actual = parseFingerprints(candidate)
  if (expected.length !== actual.length)
    return { kind: 'different-count', expected: expected.length, actual: actual.length }
  const shardNumbers = expected.flatMap((hash, i) => hash === actual[i] ? [] : [i + 1])
  return shardNumbers.length
    ? { kind: 'different-hashes', shardNumbers }
    : { kind: 'matching-hashes', count: actual.length }
}
