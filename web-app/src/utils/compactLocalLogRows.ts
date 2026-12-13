import type { LogEntry } from '@/services/app/types'

type Row = { log: LogEntry; count: number; lastTimestamp: LogEntry['timestamp'] }
const WINDOW_MS = 10_000

function time(timestamp: LogEntry['timestamp']) {
  return typeof timestamp === 'number' ? timestamp : Date.parse(timestamp)
}

/** A read-only view over adjacent identical rows; the original logs stay intact. */
export function compactLocalLogRows(logs: readonly LogEntry[], compact: boolean): Row[] {
  const rows: Row[] = []
  for (const log of logs) {
    const current = rows[rows.length - 1]
    if (compact && current && current.log.level === log.level &&
        current.log.target === log.target && current.log.message === log.message) {
      const first = time(current.log.timestamp)
      const last = time(current.lastTimestamp)
      const next = time(log.timestamp)
      if ([first, last, next].every(Number.isFinite) && next >= last && next - first <= WINDOW_MS) {
        current.count++
        current.lastTimestamp = log.timestamp
        continue
      }
    }
    rows.push({ log, count: 1, lastTimestamp: log.timestamp })
  }
  return rows
}
