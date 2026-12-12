export const CI_LOG_LIMIT = 48_000
const MAX_LINES = 400
const MAX_LINE = 2_000

const categories = [
  ['dependency', /\b(?:ERESOLVE|EBADENGINE|Could not resolve dependency)\b/i],
  ['auth', /\b(?:401 Unauthorized|403 Forbidden|permission denied|access denied)\b/i],
  ['capacity', /\b(?:ENOSPC|OOMKilled|out of memory|no space left on device)\b/i],
  ['network', /\b(?:ETIMEDOUT|ECONNRESET|ENOTFOUND|network timeout)\b/i],
  ['test', /\b(?:AssertionError|test suite failed|tests? failed)\b/i],
] as const

export type CiFinding = { line: number; signals: (typeof categories)[number][0][] }
type Review =
  | { ok: false; reason: 'empty' | 'limit' }
  | { ok: true; findings: CiFinding[]; lines: number; skipped: number }

/** Returns line numbers and fixed labels only. Raw logs are never part of a result. */
export function reviewCiLog(input: string): Review {
  if (input.length > CI_LOG_LIMIT) return { ok: false, reason: 'limit' }
  if (!input.trim()) return { ok: false, reason: 'empty' }
  const lines = input.split(/\r\n|[\r\n]/)
  if (lines.length > MAX_LINES) return { ok: false, reason: 'limit' }
  const findings: CiFinding[] = []
  let skipped = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.length > MAX_LINE) {
      skipped++
      continue
    }
    const signals = categories.filter(([, pattern]) => pattern.test(line)).map(([category]) => category)
    if (signals.length) findings.push({ line: i + 1, signals })
  }
  return { ok: true, findings, lines: lines.length, skipped }
}
